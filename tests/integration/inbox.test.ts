import { ObjectId } from "mongodb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { collections } from "@/lib/db/collections";
import { GET as listRoute } from "@/app/api/notifications/route";
import { POST as readRoute } from "@/app/api/notifications/read/route";
import { GET as streamRoute } from "@/app/api/notifications/stream/route";
import { createComment } from "@/features/comments/comment.service";
import type { EmailProvider } from "@/features/notifications/email.service";
import {
  countUnread,
  latestInboxId,
  listInbox,
  listInboxAfter,
} from "@/features/notifications/inbox.repository";
import { getInbox, markRead, notifyAdminsOfNewRequest } from "@/features/notifications/inbox.service";
import { enqueueAdminAlert, processNotificationJobs } from "@/features/notifications/notification.service";
import { approveRequest, createBloodRequest } from "@/features/requests/request.service";
import {
  createAdmin,
  createUser,
  insertRequest,
  jobsFor,
  PHONE,
  requestValues,
  viewerFor,
} from "./support/fixtures";
import { signInAs } from "./support/session";

const noEmail: EmailProvider = { send: vi.fn() };

async function secondAdmin() {
  return createUser({ role: "admin", email: "admin2@bloodlink.test", name: "Second Admin" });
}

describe("new request notifications for moderators", () => {
  it("notifies every admin once, and nobody else, when a request is submitted", async () => {
    const [admin1, admin2, member] = [await createAdmin(), await secondAdmin(), await createUser()];
    const owner = await createUser({ name: "Rahim Uddin" });

    const id = await createBloodRequest(
      await viewerFor(owner),
      requestValues({ hospitalName: "Square Hospital", urgency: "urgent" }),
    );

    for (const admin of [admin1, admin2]) {
      const items = await listInbox(admin._id);
      expect(items).toMatchObject([
        {
          type: "request_submitted",
          hospitalName: "Square Hospital",
          actorName: "Rahim Uddin",
          readAt: null,
        },
      ]);
      expect(items[0].requestId?.toHexString()).toBe(id);
      // Contact details never leave the request itself.
      expect(JSON.stringify(items[0])).not.toContain(PHONE);
    }
    expect(await listInbox(member._id)).toHaveLength(0);
    expect(await listInbox(owner._id)).toHaveLength(0);
  });

  it("is idempotent and skips an admin who posted the request themselves", async () => {
    const admin = await createAdmin();
    const other = await secondAdmin();
    const request = await insertRequest(admin);

    await expect(notifyAdminsOfNewRequest(request, "Admin")).resolves.toBe(1);
    await expect(notifyAdminsOfNewRequest(request, "Admin")).resolves.toBe(0);

    expect(await listInbox(admin._id)).toHaveLength(0);
    expect(await listInbox(other._id)).toHaveLength(1);
  });
});

describe("comment notifications for the request owner", () => {
  it("tells the owner about a comment, with a trimmed excerpt, but never about their own comment", async () => {
    const owner = await createUser({ name: "Owner" });
    const commenter = await createUser({ name: "Karim Ahmed" });
    const request = await insertRequest(owner);
    const requestId = request._id.toHexString();
    const long = `I can donate ${"tomorrow morning ".repeat(20)}`;

    await createComment(await viewerFor(commenter), { requestId, content: long });
    await createComment(await viewerFor(owner), { requestId, content: "Thank you, please call me." });

    const items = await listInbox(owner._id);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ type: "comment_received", actorName: "Karim Ahmed" });
    expect(items[0].excerpt!.length).toBeLessThanOrEqual(140);
    expect(await listInbox(commenter._id)).toHaveLength(0);
  });

  it("never blocks a comment if notifying fails", async () => {
    const owner = await createUser();
    const request = await insertRequest(owner);
    const { inbox } = await collections();
    const spy = vi.spyOn(inbox, "bulkWrite").mockRejectedValue(new Error("database hiccup"));
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const view = await createComment(await viewerFor(await createUser()), {
      requestId: request._id.toHexString(),
      content: "Still saved.",
    });

    expect(view.content).toBe("Still saved.");
    spy.mockRestore();
    log.mockRestore();
  });
});

describe("reading and marking notifications", () => {
  it("lists newest first with the unread count, and marks only the caller's own as read", async () => {
    const [mine, theirs] = [await createAdmin(), await secondAdmin()];
    const owner = await createUser();
    await notifyAdminsOfNewRequest(await insertRequest(owner), "A");
    await notifyAdminsOfNewRequest(await insertRequest(owner), "B");

    const snapshot = await getInbox(mine._id);
    expect(snapshot.unread).toBe(2);
    expect(snapshot.items.map((i) => i.actorName)).toEqual(["B", "A"]);

    // Someone else's ids (and junk) are ignored: they must never change another person's state.
    const theirIds = (await getInbox(theirs._id)).items.map((i) => i.id);
    await expect(markRead(mine._id, { ids: [...theirIds, "not-an-id"] })).resolves.toBe(0);
    expect(await countUnread(theirs._id)).toBe(2);
    expect(await countUnread(mine._id)).toBe(2);

    await expect(markRead(mine._id, { ids: snapshot.items.map((i) => i.id) })).resolves.toBe(2);
    expect(await countUnread(mine._id)).toBe(0);
    expect(await countUnread(theirs._id)).toBe(2);
  });

  it("marks everything read at once", async () => {
    const admin = await createAdmin();
    const owner = await createUser();
    await notifyAdminsOfNewRequest(await insertRequest(owner), "A");
    await notifyAdminsOfNewRequest(await insertRequest(owner), "B");

    await expect(markRead(admin._id, { all: true })).resolves.toBe(2);
    expect(await countUnread(admin._id)).toBe(0);
    expect((await getInbox(admin._id)).items.every((i) => i.read)).toBe(true);
  });

  it("replays what a reconnecting stream missed, oldest first", async () => {
    const admin = await createAdmin();
    const owner = await createUser();
    await notifyAdminsOfNewRequest(await insertRequest(owner), "first");
    const cursor = await latestInboxId(admin._id);
    await notifyAdminsOfNewRequest(await insertRequest(owner), "second");
    await notifyAdminsOfNewRequest(await insertRequest(owner), "third");

    expect((await listInboxAfter(admin._id, cursor)).map((d) => d.actorName)).toEqual(["second", "third"]);
    expect(await listInboxAfter(admin._id, new ObjectId())).toEqual([]);
  });
});

describe("notification routes", () => {
  const post = (body: unknown, contentType = "application/json") =>
    readRoute(
      new Request("http://localhost/api/notifications/read", {
        method: "POST",
        headers: { "content-type": contentType },
        body: JSON.stringify(body),
      }),
    );

  it("rejects guests on every route", async () => {
    expect((await listRoute()).status).toBe(401);
    expect((await post({ all: true })).status).toBe(401);
    expect((await streamRoute(new Request("http://localhost/api/notifications/stream"))).status).toBe(401);
  });

  it("returns the signed-in person's snapshot and marks it read", async () => {
    const admin = await createAdmin();
    await notifyAdminsOfNewRequest(await insertRequest(await createUser()), "Rahim");
    signInAs(admin);

    const snapshot = await (await listRoute()).json();
    expect(snapshot).toMatchObject({ unread: 1, items: [{ type: "request_submitted", read: false }] });

    expect((await post({ ids: [snapshot.items[0].id] })).status).toBe(200);
    expect(await (await listRoute()).json()).toMatchObject({ unread: 0 });
    expect((await post({ all: "yes" })).status).toBe(400);
    expect((await post({ all: true }, "text/plain")).status).toBe(415);
  });

  it("opens an event stream for a signed-in person and closes it cleanly", async () => {
    signInAs(await createAdmin());
    const controller = new AbortController();

    const response = await streamRoute(
      new Request("http://localhost/api/notifications/stream", { signal: controller.signal }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    expect(response.headers.get("x-accel-buffering")).toBe("no");
    const reader = response.body!.getReader();
    const first = new TextDecoder().decode((await reader.read()).value);
    expect(first).toContain("retry: 5000");
    controller.abort();
    // Anything already queued is still delivered; after that the stream must end.
    let result = await reader.read();
    while (!result.done) result = await reader.read();
    expect(result.done).toBe(true);
  });
});

describe("Telegram alert to moderators", () => {
  let sent: { chat_id: string; text: string }[];

  beforeEach(() => {
    sent = [];
  });
  afterEach(() => {
    vi.mocked(fetch).mockReset();
    vi.unstubAllEnvs();
  });

  function configureAdminChat() {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "123456:test-token");
    vi.stubEnv("TELEGRAM_ADMIN_CHAT_ID", "-1009876543210");
    vi.mocked(fetch).mockImplementation(async (_input, init) => {
      sent.push(JSON.parse(String(init?.body)));
      return Response.json({ ok: true, result: { message_id: 7 } });
    });
  }

  it("queues nothing when no admin chat is configured", async () => {
    const request = await insertRequest(await createUser(), { status: "pending" });
    await expect(enqueueAdminAlert(request)).resolves.toBe(0);
    expect(await jobsFor(request._id)).toEqual([]);
  });

  it("sends one alert with the review link and no contact details, then never repeats it", async () => {
    configureAdminChat();
    const owner = await createUser();
    const id = await createBloodRequest(
      await viewerFor(owner),
      requestValues({ hospitalName: "Square Hospital", description: `Call ${PHONE}` }),
    );

    expect(await jobsFor(id)).toMatchObject([{ channel: "adminalert", status: "pending" }]);
    await processNotificationJobs({ emailProvider: noEmail });
    await processNotificationJobs({ emailProvider: noEmail });

    expect(sent).toHaveLength(1);
    expect(sent[0].chat_id).toBe("-1009876543210");
    expect(sent[0].text).toContain("Square Hospital");
    expect(sent[0].text).toContain(`https://bloodlink.test/bn/admin/requests#request-${id}`);
    expect(sent[0].text).not.toContain(PHONE);
    expect(await jobsFor(id)).toMatchObject([{ status: "sent" }]);
  });

  it("drops the alert if the request was already reviewed before it went out", async () => {
    configureAdminChat();
    const admin = await createAdmin();
    const id = await createBloodRequest(await viewerFor(await createUser()), requestValues());
    await approveRequest(await viewerFor(admin), id);

    await processNotificationJobs({ emailProvider: noEmail });

    expect(sent).toHaveLength(0);
    expect((await jobsFor(id)).filter((j) => j.channel === "adminalert")).toMatchObject([
      { status: "cancelled" },
    ]);
  });
});
