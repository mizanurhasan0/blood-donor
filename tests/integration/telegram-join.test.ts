import type { ObjectId } from "mongodb";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { collections } from "@/lib/db/collections";
import { saveDonorProfileAction } from "@/features/donors/actions";
import { reviewDonorAction, reviewTelegramJoinAction } from "@/features/moderation/actions";
import { createUser } from "./support/fixtures";
import { signInAs } from "./support/session";

const sent = vi.fn(async () => new Response(JSON.stringify({ messageId: "test" }), { status: 201 }));
beforeEach(() => {
  sent.mockClear();
  vi.stubGlobal("fetch", sent);
});

const profile = {
  fullName: "Rahim Uddin",
  bloodGroup: "A-",
  district: "Dhaka",
  area: "",
  phone: "01912345678",
  available: true,
  emailNotifications: true,
  joinTelegram: true,
  reference: "01812345678",
};

describe("Telegram group requests", () => {
  const stored = async (user: { _id: ObjectId }) =>
    (await (await collections()).users.findOne({ _id: user._id }))!.donorProfile!.telegramJoin;

  it("waits for an admin, who alone can decide it", async () => {
    const donor = await createUser();
    signInAs(donor);
    await saveDonorProfileAction(profile);
    const request = await stored(donor);
    expect(request!.status).toBe("pending");
    expect(request!.reference).not.toContain("1812345678");

    await expect(reviewTelegramJoinAction(donor._id.toHexString(), "added")).resolves.toMatchObject({
      ok: false,
    });
    expect((await stored(donor))!.status).toBe("pending");

    signInAs(await createUser({ role: "admin" }));
    await reviewDonorAction(donor._id.toHexString(), "approved");
    await expect(reviewTelegramJoinAction(donor._id.toHexString(), "added")).resolves.toMatchObject({
      ok: true,
    });
    expect((await stored(donor))!.status).toBe("added");
  });

  it("goes back to pending when a rejected donor changes a number", async () => {
    const donor = await createUser();
    signInAs(donor);
    await saveDonorProfileAction(profile);
    signInAs(await createUser({ role: "admin" }));
    await reviewDonorAction(donor._id.toHexString(), "approved");
    await reviewTelegramJoinAction(donor._id.toHexString(), "rejected");

    signInAs(donor);
    await saveDonorProfileAction(profile);
    expect((await stored(donor))!.status).toBe("rejected");
    await saveDonorProfileAction({ ...profile, reference: "01712345678" });
    expect((await stored(donor))!.status).toBe("pending");
    await saveDonorProfileAction({ ...profile, joinTelegram: false });
    expect(await stored(donor)).toBeUndefined();
  });
});
