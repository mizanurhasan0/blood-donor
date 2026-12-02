import { connection } from "next/server";
import { z } from "zod";
import { getViewer } from "@/features/auth/viewer";
import { markRead } from "@/features/notifications/inbox.service";
import { jsonError } from "@/lib/utils/http";

const bodySchema = z.object({
  ids: z.array(z.string().max(24)).max(50).optional(),
  all: z.boolean().optional(),
});

/** Marks some or all of the signed-in person's notifications as read. Only ever touches their own. */
export async function POST(request: Request) {
  await connection();
  try {
    const viewer = await getViewer();
    if (!viewer) return Response.json({ error: "unauthorized" }, { status: 401 });
    if (!request.headers.get("content-type")?.includes("application/json")) {
      return Response.json({ error: "invalid" }, { status: 415 });
    }
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid" }, { status: 400 });
    const updated = await markRead(viewer.objectId, parsed.data);
    return Response.json({ updated }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}
