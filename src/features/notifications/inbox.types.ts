import type { BloodGroup } from "@/lib/constants/blood-groups";
import type { Urgency } from "@/lib/constants/site";
import type { InboxType } from "@/lib/db/collections";

/** What the browser receives for one bell notification. Safe to ship to the client: no contact details. */
export interface InboxItem {
  id: string;
  type: InboxType;
  requestId: string;
  actorName: string;
  bloodGroup: BloodGroup;
  hospitalName: string;
  district: string;
  urgency: Urgency;
  excerpt?: string;
  createdAt: string;
  read: boolean;
}

export interface InboxSnapshot {
  items: InboxItem[];
  unread: number;
}

/** Where a notification leads: moderators land on the queue with Approve/Reject, owners on their request. */
export function inboxHref(item: Pick<InboxItem, "type" | "requestId">): string {
  return item.type === "request_submitted"
    ? `/admin/requests#request-${item.requestId}`
    : `/requests/${item.requestId}`;
}
