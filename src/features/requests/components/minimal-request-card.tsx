import { CalendarDays, Hospital, MessageSquare } from "lucide-react";
import { LocalizedLink } from "@/lib/i18n/localized-link";
import { getDictionary, getLocale } from "@/lib/i18n/server";
import type { RequestSummary } from "../types";
import { BloodDrop } from "./blood-drop";
import { DistrictMapPin } from "./district-map-pin";
import { HeartbeatLine } from "./heartbeat-line";
import { PriorityPill } from "./priority-pill";
import { buildRequestCardText } from "./request-card-text";

/**
 * The everyday request card: navy like the featured one, and compact. The blood group on the left, the request
 * in the middle, the district on a small map on the right. The whole card is one link.
 * Request-time only, like every card that shows a relative or localized date.
 */
export async function MinimalRequestCard({ request }: { request: RequestSummary }) {
  const [t, lang] = await Promise.all([getDictionary(), getLocale()]);
  const text = buildRequestCardText(t, lang, request);

  return (
    <article
      className="group relative isolate overflow-hidden rounded-[1.5rem] border border-[#7daaff]/40 text-white shadow-card transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-popover motion-reduce:transition-none motion-reduce:hover:translate-y-0"
      style={{ backgroundImage: "linear-gradient(135deg, #142c5c 0%, #0b1a3a 100%)" }}
    >
      <div className="flex items-stretch gap-3 p-4 pb-8 sm:gap-5 sm:p-5 sm:pb-9">
        <div className="flex shrink-0 items-center">
          <BloodDrop
            id={`min-${request.id}`}
            group={request.bloodGroup}
            label={`${t.requests.bloodGroup} ${request.bloodGroup}`}
            muted={text.closed}
            className="h-[3.4rem] w-[2.6rem] sm:h-[4rem] sm:w-[3rem]"
          />
        </div>

        <div className="flex min-w-0 flex-1 flex-col justify-center gap-2">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <h3 className="text-lg leading-tight font-bold sm:text-xl">{text.units}</h3>
            <PriorityPill
              urgency={request.urgency}
              closed={text.closed}
              label={text.closed ? text.status : text.priority}
              className="text-xs sm:text-sm"
            />
          </div>
          <p className="flex items-start gap-2 text-[0.95rem] leading-snug font-semibold text-white sm:text-base">
            <Hospital className="mt-0.5 size-5 shrink-0 text-white/85" aria-hidden="true" />
            <span className="line-clamp-2 min-w-0 break-words">{request.hospitalName}</span>
          </p>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-200">
            <span className="flex items-center gap-1.5 whitespace-nowrap">
              <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
              <span>
                <span className="sr-only">{t.requests.neededBy} </span>
                {text.neededDate}
              </span>
            </span>
            <span aria-hidden="true" className="h-4 w-px bg-white/25" />
            <span className="flex items-center gap-1.5 whitespace-nowrap">
              <MessageSquare className="size-4 shrink-0" aria-hidden="true" />
              {text.comments}
            </span>
          </p>
        </div>

        <div className="relative hidden w-28 shrink-0 min-[480px]:block sm:w-36">
          <DistrictMapPin
            district={request.district}
            label={text.district}
            zoom={4.5}
            className="h-full min-h-24 rounded-2xl border border-sky-300/40"
          />
        </div>
      </div>

      <HeartbeatLine
        seed={request.id}
        tone={text.closed ? "closed" : request.urgency === "urgent" ? "urgent" : "normal"}
        className="bottom-1.5"
      />

      <LocalizedLink
        href={`/requests/${request.id}`}
        aria-label={`${text.linkLabel} · ${t.requests.card.view} ${t.requests.card.details}`}
        className="absolute inset-0 z-20 rounded-[1.5rem] focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-brand"
      />
    </article>
  );
}

export function MinimalRequestCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex min-h-36 items-center gap-4 rounded-[1.5rem] border border-outline/60 bg-card p-5"
    >
      <div className="size-20 shrink-0 animate-pulse rounded-full bg-elevated" />
      <div className="flex flex-1 flex-col gap-3">
        <div className="h-5 w-40 animate-pulse rounded bg-elevated" />
        <div className="h-4 w-3/4 animate-pulse rounded bg-elevated" />
        <div className="h-4 w-1/2 animate-pulse rounded bg-elevated" />
      </div>
      <div className="hidden h-24 w-32 animate-pulse rounded-2xl bg-elevated sm:block" />
    </div>
  );
}

export function HeroRequestCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="min-h-64 animate-pulse rounded-[1.75rem] border border-outline/60 bg-card lg:min-h-56"
    />
  );
}
