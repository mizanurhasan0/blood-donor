import "server-only";
import { ObjectId } from "mongodb";
import { divisionOf } from "@/lib/constants/locations";
import {
  collections,
  type DonorApprovalDoc,
  type DonorProfileDoc,
  type TelegramJoinDoc,
} from "@/lib/db/collections";
import { decrypt, encrypt } from "@/lib/security/crypto";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { AppError } from "@/lib/utils/result";
import type { DonorProfileInput, DonorProfileValues, PreferencesValues } from "@/lib/validators/donor";
import type { Viewer } from "@/features/auth/viewer";
import {
  deleteCommentsForRequests,
  softDeleteCommentsByAuthor,
} from "@/features/comments/comment.repository";
import { announcePendingDonor } from "@/features/notifications/inbox.service";
import { deleteJobsForRequests } from "@/features/notifications/notification.repository";
import { TelegramService } from "@/features/notifications/telegram.service";
import { deleteRequests, findRequestsByCreator } from "@/features/requests/request.repository";
import { deleteObject } from "@/features/storage/file-storage.service";
import {
  deleteUser,
  findUserById,
  saveDonorProfile,
  updateDonorFlags,
} from "@/features/users/user.repository";

/**
 * The group request after a save. A decision already made stands while the numbers are unchanged;
 * changing either one sends it back to the admin.
 */
function nextTelegramJoin(
  current: DonorProfileDoc | undefined,
  values: DonorProfileValues,
): TelegramJoinDoc | undefined {
  const existing = current?.telegramJoin;
  // Someone already added stays on record so admins know who is in the group.
  if (!values.joinTelegram) return existing?.status === "added" ? existing : undefined;
  const open = (stored?: string) => (stored ? decrypt(stored) : "");
  if (existing && open(current?.phone) === values.phone && open(existing.reference) === values.reference) {
    return existing;
  }
  return {
    status: "pending",
    reference: values.reference ? encrypt(values.reference) : undefined,
    requestedAt: new Date(),
  };
}

/**
 * New donors wait for an admin. An approved donor goes back to waiting when the blood group or number
 * changes; a rejected one does on any save, which is how they ask again.
 */
function nextApproval(
  current: DonorProfileDoc | undefined,
  values: DonorProfileValues,
): DonorApprovalDoc | undefined {
  if (!current) return { status: "pending" };
  const status = current.approval?.status ?? "approved";
  if (status === "rejected") return { status: "pending" };
  const phone = current.phone ? decrypt(current.phone) : "";
  const changed = current.bloodGroup !== values.bloodGroup || phone !== values.phone;
  return status === "approved" && changed ? { status: "pending" } : current.approval;
}

export async function saveProfile(viewer: Viewer, values: DonorProfileValues): Promise<void> {
  const current = (await findUserById(viewer.objectId))?.donorProfile;
  const telegramJoin = nextTelegramJoin(current, values);
  const approval = nextApproval(current, values);
  await saveDonorProfile(viewer.objectId, {
    fullName: values.fullName,
    bloodGroup: values.bloodGroup,
    division: divisionOf(values.district),
    district: values.district,
    area: values.area || undefined,
    phone: values.phone ? encrypt(values.phone) : undefined,
    available: values.available,
    emailNotifications: values.emailNotifications,
    ...(telegramJoin ? { telegramJoin } : {}),
    ...(approval ? { approval } : {}),
  });
  // Only the move into waiting is news; saving again while waiting is not.
  if (approval?.status === "pending" && current?.approval?.status !== "pending") {
    await announcePendingDonor({
      userId: viewer.objectId,
      name: values.fullName,
      bloodGroup: values.bloodGroup,
      district: values.district,
    });
  }
}

/** Form defaults for editing, with the stored phone decrypted for its owner only. */
export async function getProfileFormValues(viewer: Viewer): Promise<DonorProfileInput | null> {
  const user = await findUserById(viewer.objectId);
  const profile = user?.donorProfile;
  if (!profile) return null;
  return {
    fullName: profile.fullName,
    bloodGroup: profile.bloodGroup,
    district: profile.district,
    area: profile.area ?? "",
    phone: profile.phone ? decrypt(profile.phone) : "",
    available: profile.available,
    emailNotifications: profile.emailNotifications,
    joinTelegram: Boolean(profile.telegramJoin),
    reference: profile.telegramJoin?.reference ? decrypt(profile.telegramJoin.reference) : "",
  };
}

export async function updatePreferences(viewer: Viewer, values: Partial<PreferencesValues>): Promise<void> {
  if (!(await updateDonorFlags(viewer.objectId, values))) {
    throw new AppError("donorProfileRequired", "INVALID");
  }
}

export async function unsubscribeUser(userId: string): Promise<void> {
  if (!ObjectId.isValid(userId)) return;
  await updateDonorFlags(new ObjectId(userId), { emailNotifications: false });
}

export async function createTelegramLink(viewer: Viewer): Promise<string> {
  if (!viewer.donor) throw new AppError("donorProfileRequired", "INVALID");
  if (viewer.donor.approval !== "approved") throw new AppError("donorNotApproved", "FORBIDDEN");
  const limit = await enforceRateLimit("telegramLink", viewer.id);
  if (!limit.ok) throw new AppError("telegramLinkRateLimited", "RATE_LIMITED");
  return TelegramService.createLinkToken(viewer.objectId);
}

/**
 * Permanently removes the account: the user's own requests (with their
 * documents, comments and jobs) are deleted, and comments they left on other
 * requests are blanked so conversations keep their shape.
 */
export async function deleteAccount(viewer: Viewer): Promise<void> {
  const own = await findRequestsByCreator(viewer.objectId);
  const ids = own.map((r) => r._id);
  await Promise.all(
    own.flatMap((r) => (r.prescription ? [deleteObject(r.prescription.key).catch(() => undefined)] : [])),
  );
  await Promise.all([deleteCommentsForRequests(ids), deleteJobsForRequests(ids)]);
  await deleteRequests(ids);
  await softDeleteCommentsByAuthor(viewer.objectId);
  const { telegramLinks, revealLogs } = await collections();
  await Promise.all([
    telegramLinks.deleteMany({ userId: viewer.objectId }),
    revealLogs.deleteMany({ userId: viewer.objectId }),
  ]);
  await deleteUser(viewer.objectId);
}
