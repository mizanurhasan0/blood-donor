// Owner: notifications area. Copy for the header bell, its dropdown, and the pop-up alerts.
// `bn` is type-checked against `en`, so both must keep the same keys.

export const en = {
  title: "Notifications",
  open: "Open notifications",
  unreadLabel: "{count} unread",
  empty: "You're all caught up.",
  emptyHint: "New requests and comments will show up here.",
  markAllRead: "Mark all as read",
  requestSubmitted: "New blood request awaiting review",
  commentReceived: "{name} commented on your request",
  donorSubmitted: "{name} is waiting for donor approval",
  donorApproved: "Your donor profile is approved",
  donorRejected: "Your donor registration was not approved",
  urgent: "Urgent",
  dismiss: "Dismiss",
  enableAlerts: "Turn on desktop alerts",
  alertsOn: "Desktop alerts are on",
  alertsBlocked: "Desktop alerts are blocked. Allow notifications for this site in your browser settings.",
  loadError: "Couldn't load notifications.",
  retry: "Try again",
};

export const bn: typeof en = {
  title: "বিজ্ঞপ্তি",
  open: "বিজ্ঞপ্তি খুলুন",
  unreadLabel: "{count}টি না-পড়া",
  empty: "সব বিজ্ঞপ্তি দেখা হয়ে গেছে।",
  emptyHint: "নতুন অনুরোধ ও মন্তব্য এখানে দেখা যাবে।",
  markAllRead: "সব পড়া হয়েছে চিহ্নিত করুন",
  requestSubmitted: "যাচাইয়ের অপেক্ষায় নতুন রক্তের অনুরোধ",
  commentReceived: "{name} আপনার অনুরোধে মন্তব্য করেছেন",
  donorSubmitted: "{name} রক্তদাতা অনুমোদনের অপেক্ষায় আছেন",
  donorApproved: "আপনার রক্তদাতা প্রোফাইল অনুমোদিত হয়েছে",
  donorRejected: "আপনার রক্তদাতা নিবন্ধন অনুমোদিত হয়নি",
  urgent: "জরুরি",
  dismiss: "বন্ধ করুন",
  enableAlerts: "ডেস্কটপ সতর্কবার্তা চালু করুন",
  alertsOn: "ডেস্কটপ সতর্কবার্তা চালু আছে",
  alertsBlocked: "ডেস্কটপ সতর্কবার্তা বন্ধ করা আছে। ব্রাউজারের সেটিংসে এই সাইটের জন্য নোটিফিকেশন অনুমতি দিন।",
  loadError: "বিজ্ঞপ্তি লোড করা যায়নি।",
  retry: "আবার চেষ্টা করুন",
};
