import "server-only";
import { ObjectId } from "mongodb";
import { collections, type BloodRequestDoc, type CommentDoc, type InboxDoc } from "@/lib/db/collections";
import { findRequestById } from "@/features/requests/request.repository";
import { countUnread, insertInbox, listInbox, markInboxRead, type NewInboxItem } from "./inbox.repository";
import type { InboxItem, InboxSnapshot } from "./inbox.types";
import { enqueueAdminAlert } from "./notification.service";

const EXCERPT_LENGTH = 140;

export function toInboxItem(doc: InboxDoc): InboxItem {
  return {
    id: doc._id.toHexString(),
    type: doc.type,
    requestId: doc.requestId.toHexString(),
    actorName: doc.actorName,
    bloodGroup: doc.bloodGroup,
    hospitalName: doc.hospitalName,
    district: doc.district,
    urgency: doc.urgency,
    excerpt: doc.excerpt,
    createdAt: doc.createdAt.toISOString(),
    read: doc.readAt !== null,
  };
}

export async function getInbox(recipientId: ObjectId, limit = 20): Promise<InboxSnapshot> {
  const [docs, unread] = await Promise.all([listInbox(recipientId, limit), countUnread(recipientId)]);
  return { items: docs.map(toInboxItem), unread };
}

/** Accepts only well-formed ids; anything else is ignored rather than trusted. */
export async function markRead(
  recipientId: ObjectId,
  input: { ids?: string[]; all?: boolean },
): Promise<number> {
  if (input.all) return markInboxRead(recipientId, "all");
  const ids = (input.ids ?? []).filter((id) => ObjectId.isValid(id)).map((id) => new ObjectId(id));
  return ids.length ? markInboxRead(recipientId, ids) : 0;
}

function base(request: BloodRequestDoc, actorName: string, createdAt: Date) {
  return {
    requestId: request._id,
    actorName,
    bloodGroup: request.bloodGroup,
    hospitalName: request.hospitalName,
    district: request.district,
    urgency: request.urgency,
    createdAt,
  };
}

/** Tells every moderator, except the poster, that a request is waiting for review. */
export async function notifyAdminsOfNewRequest(request: BloodRequestDoc, actorName: string): Promise<number> {
  const { users } = await collections();
  const admins = await users
    .find({ role: "admin", _id: { $ne: request.creatorId } }, { projection: { _id: 1 } })
    .toArray();
  const now = new Date();
  const items: NewInboxItem[] = admins.map((admin) => ({
    ...base(request, actorName, now),
    recipientId: admin._id,
    type: "request_submitted",
    dedupeKey: `request:${request._id.toHexString()}:${admin._id.toHexString()}`,
  }));
  return insertInbox(items);
}

/** Tells the person who posted a request that someone commented on it. Never notifies you about yourself. */
export async function notifyOwnerOfComment(
  request: BloodRequestDoc,
  comment: Pick<CommentDoc, "_id" | "authorId" | "content" | "createdAt">,
  actorName: string,
): Promise<number> {
  if (comment.authorId.equals(request.creatorId)) return 0;
  const excerpt = comment.content.replace(/\s+/g, " ").trim().slice(0, EXCERPT_LENGTH);
  return insertInbox([
    {
      ...base(request, actorName, comment.createdAt),
      recipientId: request.creatorId,
      type: "comment_received",
      dedupeKey: `comment:${comment._id.toHexString()}`,
      excerpt,
    },
  ]);
}

/**
 * Called right after a request is created. Notifying is best effort: a failure here
 * is logged and must never make the person's own submission fail.
 */
export async function announceNewRequest(requestId: ObjectId, actorName: string): Promise<void> {
  try {
    const request = await findRequestById(requestId.toHexString());
    if (!request) return;
    await Promise.all([notifyAdminsOfNewRequest(request, actorName), enqueueAdminAlert(request)]);
  } catch (error) {
    console.error("[inbox] could not announce a new request", error);
  }
}

/** Called right after a comment is saved. Best effort, like announceNewRequest. */
export async function announceNewComment(
  request: BloodRequestDoc,
  comment: Pick<CommentDoc, "_id" | "authorId" | "content" | "createdAt">,
  actorName: string,
): Promise<void> {
  try {
    await notifyOwnerOfComment(request, comment, actorName);
  } catch (error) {
    console.error("[inbox] could not announce a new comment", error);
  }
}
