"use server";

import { ObjectId } from "mongodb";
import { refresh } from "next/cache";
import { z } from "zod";
import { runAction } from "@/lib/utils/action";
import { AppError } from "@/lib/utils/result";
import { objectIdSchema } from "@/lib/validators/common";
import { requireAdmin } from "@/features/auth/viewer";
import { clearCommentReports } from "@/features/comments/comment.repository";
import { announceDonorDecision } from "@/features/notifications/inbox.service";
import { invalidateRequests } from "@/features/requests/cache";
import { approveRequest, dismissRequestReports, rejectRequest } from "@/features/requests/request.service";
import { reviewDonor, reviewTelegramJoin } from "@/features/users/user.repository";

export async function approveRequestAction(requestId: string) {
  return runAction(async () => {
    const admin = await requireAdmin();
    const id = objectIdSchema.parse(requestId);
    const queued = await approveRequest(admin, id);
    invalidateRequests([id], "immediate");
    return queued;
  }, "Published. Notifications are queued.");
}

export async function rejectRequestAction(requestId: string, note: string) {
  return runAction(async () => {
    const admin = await requireAdmin();
    const id = objectIdSchema.parse(requestId);
    await rejectRequest(admin, id, z.string().trim().max(300).parse(note));
    invalidateRequests([id], "immediate");
  }, "Request rejected.");
}

export async function reviewDonorAction(userId: string, decision: "approved" | "rejected", note = "") {
  return runAction(async () => {
    const admin = await requireAdmin();
    const id = new ObjectId(objectIdSchema.parse(userId));
    const status = z.enum(["approved", "rejected"]).parse(decision);
    const reason = z.string().trim().max(300).parse(note);
    if (!(await reviewDonor(id, admin.objectId, status, reason))) {
      throw new AppError("This request was already handled.", "INVALID");
    }
    await announceDonorDecision(id, status, reason);
    invalidateRequests([], "immediate");
    refresh();
  });
}

export async function reviewTelegramJoinAction(userId: string, decision: "added" | "rejected") {
  return runAction(async () => {
    const admin = await requireAdmin();
    const id = new ObjectId(objectIdSchema.parse(userId));
    const status = z.enum(["added", "rejected"]).parse(decision);
    if (!(await reviewTelegramJoin(id, admin.objectId, status))) {
      throw new AppError("This request was already handled.", "INVALID");
    }
    refresh();
  });
}

export async function dismissReportsAction(kind: "request" | "comment", targetId: string) {
  return runAction(async () => {
    const admin = await requireAdmin();
    const id = objectIdSchema.parse(targetId);
    if (kind === "request") await dismissRequestReports(admin, id);
    else await clearCommentReports(new ObjectId(id));
    invalidateRequests([], "immediate");
  }, "Reports dismissed.");
}
