import { connection } from "next/server";
import { getViewer } from "@/features/auth/viewer";
import { getInbox } from "@/features/notifications/inbox.service";
import { jsonError } from "@/lib/utils/http";

/** The signed-in person's latest bell notifications and their unread count. */
export async function GET() {
  await connection();
  try {
    const viewer = await getViewer();
    if (!viewer) return Response.json({ error: "unauthorized" }, { status: 401 });
    return Response.json(await getInbox(viewer.objectId), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}
