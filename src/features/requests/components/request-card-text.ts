import { formatDate, formatNumber, interpolate } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/messages";
import type { RequestSummary } from "../types";

/** The wording every home-page request card shows, built once so the designs never drift apart. */
export function buildRequestCardText(t: Dictionary, lang: Locale, request: RequestSummary) {
  const card = t.requests.card;
  const units = interpolate(request.units === 1 ? card.unitsNeededOne : card.unitsNeededOther, {
    count: formatNumber(request.units, lang),
  });
  const comments = interpolate(request.commentCount === 1 ? card.commentsOne : card.commentsOther, {
    count: formatNumber(request.commentCount, lang),
  });
  const district = (t.geo.districts as Record<string, string>)[request.district] ?? request.district;
  return {
    units,
    comments,
    district,
    neededDate: formatDate(request.neededAt, lang),
    priority: t.requests.urgency[request.urgency],
    status: t.requests.status[request.status],
    closed: request.status !== "published",
    linkLabel: `${units} · ${request.hospitalName} · ${district}`,
  };
}
