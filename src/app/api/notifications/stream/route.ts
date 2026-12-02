import { ObjectId } from "mongodb";
import { connection } from "next/server";
import { getViewer } from "@/features/auth/viewer";
import { toInboxItem } from "@/features/notifications/inbox.service";
import { countUnread, latestInboxId, listInboxAfter } from "@/features/notifications/inbox.repository";

const POLL_MS = 4_000;
const HEARTBEAT_MS = 20_000;
/** Reconnecting now and then re-checks the session and role, and recycles idle proxy connections. */
const MAX_LIFETIME_MS = 10 * 60_000;

/**
 * Live notifications over Server-Sent Events. Each open stream checks the database every few
 * seconds for newer notifications for this person only, so it works across restarts and any
 * number of app instances. The browser reconnects by itself and sends Last-Event-ID, so
 * anything created while it was disconnected is replayed.
 */
export async function GET(request: Request) {
  await connection();
  const viewer = await getViewer();
  if (!viewer) return Response.json({ error: "unauthorized" }, { status: 401 });

  const lastEventId = request.headers.get("last-event-id");
  let cursor: ObjectId | null =
    lastEventId && ObjectId.isValid(lastEventId)
      ? new ObjectId(lastEventId)
      : await latestInboxId(viewer.objectId);

  const encoder = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      let busy = false;
      const send = (chunk: string) => {
        if (!closed) controller.enqueue(encoder.encode(chunk));
      };

      const poll = setInterval(async () => {
        if (busy || closed) return;
        busy = true;
        try {
          const fresh = await listInboxAfter(viewer.objectId, cursor);
          if (fresh.length > 0) {
            cursor = fresh[fresh.length - 1]._id;
            const unread = await countUnread(viewer.objectId);
            for (const doc of fresh) {
              const payload = JSON.stringify({ item: toInboxItem(doc), unread });
              send(`id: ${doc._id.toHexString()}\nevent: notification\ndata: ${payload}\n\n`);
            }
          }
        } catch (error) {
          console.error("[notifications] stream poll failed", error);
        } finally {
          busy = false;
        }
      }, POLL_MS);
      const heartbeat = setInterval(() => send(": ping\n\n"), HEARTBEAT_MS);
      const lifetime = setTimeout(() => cleanup(), MAX_LIFETIME_MS);

      cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(poll);
        clearInterval(heartbeat);
        clearTimeout(lifetime);
        try {
          controller.close();
        } catch {
          // Already closed by the client.
        }
      };
      request.signal.addEventListener("abort", cleanup);

      send("retry: 5000\n\n");
      send("event: ready\ndata: {}\n\n");
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      // Tell nginx not to buffer this response, or events would arrive in bursts.
      "X-Accel-Buffering": "no",
    },
  });
}
