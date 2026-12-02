import type { BloodGroup } from "@/lib/constants/blood-groups";
import type { Urgency } from "@/lib/constants/site";
import type { InboxType } from "@/lib/db/collections";

/** What the browser receives for one bell notification. Safe to ship to the client: no contact details. */
export interface InboxItem {
  id: string;
  type: InboxType;
  requestId?: string;
  actorName: string;
  bloodGroup: BloodGroup;
  hospitalName?: string;
  district: string;
  urgency?: Urgency;
  excerpt?: string;
  createdAt: string;
  read: boolean;
}

export interface InboxSnapshot {
  items: InboxItem[];
  unread: number;
}

/** Where a notification leads: moderators land on the queue to act, everyone else on their own page. */
export function inboxHref(item: Pick<InboxItem, "type" | "requestId">): string {
  if (item.type === "donor_submitted") return "/admin/requests?view=donors";
  if (item.type === "donor_approved" || item.type === "donor_rejected") return "/account";
  if (item.type === "request_submitted") return `/admin/requests#request-${item.requestId}`;
  return `/requests/${item.requestId}`;
}
