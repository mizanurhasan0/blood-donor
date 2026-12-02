import { Card } from "@/components/ui/card";
import { interpolate } from "@/lib/i18n/format";
import { getDictionary } from "@/lib/i18n/server";
import type { Viewer } from "@/features/auth/viewer";

/** Tells a registered donor that an admin still has to approve them, or why they were not. */
export async function ApprovalNotice({ donor }: { donor: NonNullable<Viewer["donor"]> }) {
  if (donor.approval === "approved") return null;
  const copy = (await getDictionary()).donor.form;
  const rejected = donor.approval === "rejected";
  return (
    <Card role="status" className={rejected ? "border-brand/50 p-5" : "border-warning/50 p-5"}>
      <h2 className="font-semibold">{rejected ? copy.rejectedTitle : copy.pendingTitle}</h2>
      <p className="mt-1 text-sm text-muted">{rejected ? copy.rejectedText : copy.pendingText}</p>
      {rejected && donor.rejectionNote && (
        <p className="mt-2 text-sm">{interpolate(copy.rejectedReason, { reason: donor.rejectionNote })}</p>
      )}
    </Card>
  );
}
