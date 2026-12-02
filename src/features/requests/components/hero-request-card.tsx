import { ArrowRight, CalendarDays, Hospital, MessageSquare } from "lucide-react";
import { LocalizedLink } from "@/lib/i18n/localized-link";
import { getDictionary, getLocale } from "@/lib/i18n/server";
import { cn } from "@/lib/utils/cn";
import type { RequestSummary } from "../types";
import { BloodDrop } from "./blood-drop";
import { DistrictMapPin } from "./district-map-pin";
import { HeartbeatLine } from "./heartbeat-line";
import { PriorityPill } from "./priority-pill";
import { buildRequestCardText } from "./request-card-text";

/**
 * The featured request on the home page: a wide card with a brand panel on the left, the request
 * in the middle, and its district on a map with a "View Details" button on the right.
 * Request-time only: the whole card is one link to the request page.
 */
export async function HeroRequestCard({ request }: { request: RequestSummary }) {
  const [t, lang] = await Promise.all([getDictionary(), getLocale()]);
  const text = buildRequestCardText(t, lang, request);
  const hero = t.requests.card.hero;
  const bangla = lang === "bn";

  return (
    <article
      className="group relative isolate overflow-hidden rounded-[1.75rem] border border-white/10 shadow-popover transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-[0_18px_50px_-12px_rgb(225_29_72_/_0.35)] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
      style={{ backgroundImage: "radial-gradient(ellipse at 72% 0%, #0d2147 0%, #08142f 52%, #050b1d 100%)" }}
    >
      <div className="grid lg:grid-cols-[minmax(17rem,27%)_1fr_minmax(17rem,31%)]">
        {/* Brand panel */}
        <div
          className="relative flex items-center gap-4 overflow-hidden px-6 py-5 sm:px-8 lg:rounded-r-[4.5rem] lg:py-8"
          style={{
            backgroundImage: "linear-gradient(125deg, #ff4a68 0%, #e0123a 38%, #a10823 72%, #6b0a1d 100%)",
          }}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-1/2 -left-1/4 h-[160%] w-1/2 rotate-12 bg-linear-to-r from-white/25 via-white/5 to-transparent"
          />
          <HeroDrop />
          <div className="relative flex min-w-0 flex-col">
            <p
              className={cn(
                "leading-none text-white drop-shadow-[0_2px_2px_rgb(0_0_0_/_0.25)]",
                bangla
                  ? "text-[clamp(1.5rem,3.2vw,2rem)] font-bold"
                  : "-rotate-3 font-script text-[clamp(2.1rem,4.6vw,3rem)] font-bold",
              )}
            >
              {hero.tagline}
            </p>
            <span aria-hidden="true" className="mt-1 mb-2 h-0.5 w-3/4 -rotate-2 rounded-full bg-white/70" />
            <p className="text-sm leading-snug font-medium text-white/90 sm:text-base">
              {hero.lineOne}
              <br />
              {hero.lineTwo}
            </p>
          </div>
        </div>

        {/* The request */}
        <div className="relative flex items-center gap-4 px-6 py-5 sm:gap-6 sm:px-8 lg:py-8">
          <BloodDrop
            id={`hero-${request.id}`}
            group={request.bloodGroup}
            label={`${t.requests.bloodGroup} ${request.bloodGroup}`}
            muted={text.closed}
            className="h-[4.5rem] w-[3.5rem] sm:h-[5.5rem] sm:w-[4.25rem]"
          />
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h3 className="text-2xl leading-tight font-bold text-white sm:text-[1.75rem]">{text.units}</h3>
              <PriorityPill
                urgency={request.urgency}
                closed={text.closed}
                label={text.closed ? text.status : text.priority}
              />
            </div>
            <p className="flex items-start gap-3 text-lg leading-snug font-semibold text-white sm:text-xl">
              <Hospital className="mt-0.5 size-6 shrink-0 text-white/85" aria-hidden="true" />
              <span className="min-w-0 break-words">{request.hospitalName}</span>
            </p>
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-300 sm:text-base">
              <span className="flex items-center gap-2 whitespace-nowrap">
                <CalendarDays className="size-5 shrink-0" aria-hidden="true" />
                <span>
                  <span className="sr-only">{t.requests.neededBy} </span>
                  {text.neededDate}
                </span>
              </span>
              <span aria-hidden="true" className="h-5 w-px bg-white/25" />
              <span className="flex items-center gap-2 whitespace-nowrap">
                <MessageSquare className="size-5 shrink-0" aria-hidden="true" />
                {text.comments}
              </span>
            </p>
          </div>
        </div>

        {/* Map and call to action */}
        <div className="relative p-4 pt-0 sm:p-5 lg:py-6 lg:pr-6 lg:pl-0">
          <DistrictMapPin
            district={request.district}
            label={text.district}
            zoom={4.5}
            className="h-44 rounded-2xl border border-sky-400/20 shadow-[inset_0_0_30px_rgb(14_165_233_/_0.12)] sm:h-48 lg:h-full lg:min-h-44"
          />
          <span className="absolute right-7 bottom-7 inline-flex items-center gap-2 rounded-full bg-linear-to-r from-[#ff3355] to-[#e0123a] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_22px_-6px_rgb(225_29_72_/_0.7)] transition-transform group-hover:translate-x-0.5 sm:text-base lg:right-9 lg:bottom-9">
            {hero.viewDetails}
            <ArrowRight className="size-4 sm:size-5" aria-hidden="true" />
          </span>
        </div>
      </div>

      {/* Heartbeat line running under the request */}
      <HeartbeatLine
        seed={request.id}
        tone={text.closed ? "closed" : request.urgency === "urgent" ? "urgent" : "normal"}
        className="bottom-3 hidden lg:block"
      />

      <LocalizedLink
        href={`/requests/${request.id}`}
        aria-label={`${text.linkLabel} · ${hero.viewDetails}`}
        className="absolute inset-0 z-20 rounded-[1.75rem] focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-brand"
      />
    </article>
  );
}

/** Large glossy drop with a white cross, standing on a soft glowing base. */
function HeroDrop() {
  return (
    <span aria-hidden="true" className="relative block h-28 w-24 shrink-0 sm:h-32 sm:w-28">
      <span className="absolute inset-x-0 bottom-0 h-4 rounded-[50%] border border-white/40 bg-white/15 blur-[1px]" />
      <span className="absolute inset-x-2 bottom-1 h-2.5 rounded-[50%] border border-white/50" />
      <svg
        viewBox="0 0 96 120"
        className="absolute inset-x-0 top-0 h-[92%] w-full drop-shadow-[0_8px_10px_rgb(60_0_10_/_0.5)]"
      >
        <defs>
          <linearGradient id="hero-drop-fill" x1="0.2" x2="0.85" y1="0" y2="1">
            <stop stopColor="#ff6b84" />
            <stop offset="0.45" stopColor="#e60a35" />
            <stop offset="1" stopColor="#8f0620" />
          </linearGradient>
        </defs>
        <path
          d="M48 4C38 22 8 58 8 82a40 40 0 0 0 80 0C88 58 58 22 48 4Z"
          fill="url(#hero-drop-fill)"
          stroke="#fff"
          strokeOpacity="0.9"
          strokeWidth="3"
        />
        <path
          d="M30 56c-6 10-10 18-9 26"
          fill="none"
          stroke="#fff"
          strokeOpacity="0.55"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path d="M42 62h12v10h10v12H54v10H42V84H32V72h10V62Z" fill="#fff" />
      </svg>
    </span>
  );
}
