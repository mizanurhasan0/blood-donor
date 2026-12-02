import "server-only";
import { ObjectId, type AnyBulkWriteOperation } from "mongodb";
import { collections, type InboxDoc } from "@/lib/db/collections";

export type NewInboxItem = Omit<InboxDoc, "_id" | "readAt">;

/** Inserts notifications idempotently: an existing dedupe key is never duplicated or reset. */
export async function insertInbox(items: NewInboxItem[]): Promise<number> {
  if (items.length === 0) return 0;
  const { inbox } = await collections();
  const ops: AnyBulkWriteOperation<InboxDoc>[] = items.map((item) => ({
    updateOne: {
      filter: { dedupeKey: item.dedupeKey },
      update: { $setOnInsert: { ...item, _id: new ObjectId(), readAt: null } },
      upsert: true,
    },
  }));
  const result = await inbox.bulkWrite(ops, { ordered: false });
  return result.upsertedCount;
}

/** Newest first. */
export async function listInbox(recipientId: ObjectId, limit = 20): Promise<InboxDoc[]> {
  const { inbox } = await collections();
  return inbox.find({ recipientId }).sort({ _id: -1 }).limit(limit).toArray();
}

export async function countUnread(recipientId: ObjectId): Promise<number> {
  const { inbox } = await collections();
  return inbox.countDocuments({ recipientId, readAt: null });
}

/** The newest notification id, used as the starting point of a live stream. */
export async function latestInboxId(recipientId: ObjectId): Promise<ObjectId | null> {
  const { inbox } = await collections();
  const doc = await inbox
    .find({ recipientId }, { projection: { _id: 1 } })
    .sort({ _id: -1 })
    .limit(1)
    .next();
  return doc?._id ?? null;
}

/** Notifications created after `after`, oldest first, so a live stream can replay what a reconnect missed. */
export async function listInboxAfter(
  recipientId: ObjectId,
  after: ObjectId | null,
  limit = 50,
): Promise<InboxDoc[]> {
  const { inbox } = await collections();
  return inbox
    .find({ recipientId, ...(after ? { _id: { $gt: after } } : {}) })
    .sort({ _id: 1 })
    .limit(limit)
    .toArray();
}

/** Marks some (or all) of one person's notifications as read. Never touches anyone else's. */
export async function markInboxRead(recipientId: ObjectId, ids: ObjectId[] | "all"): Promise<number> {
  const { inbox } = await collections();
  const filter =
    ids === "all" ? { recipientId, readAt: null } : { recipientId, _id: { $in: ids }, readAt: null };
  const result = await inbox.updateMany(filter, { $set: { readAt: new Date() } });
  return result.modifiedCount;
}
