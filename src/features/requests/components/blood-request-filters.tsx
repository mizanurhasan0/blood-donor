"use client";

import { Search, SlidersHorizontal } from "lucide-react";
import {
  useEffect,
  useEffectEvent,
  useId,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { Combobox } from "@/components/ui/combobox";
import { Field, Input } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { SelectMenu } from "@/components/ui/select-menu";
import { useDebounce } from "@/hooks/use-debounce";
import { BLOOD_GROUPS } from "@/lib/constants/blood-groups";
import { DISTRICTS } from "@/lib/constants/locations";
import { formatNumber } from "@/lib/i18n/format";
import { useLocale, useT } from "@/lib/i18n/locale-context";
import { cn } from "@/lib/utils/cn";
import { useRequestFilters } from "../hooks/use-request-filters";

/** Turns the shared dark form controls light inside the white search bar. */
const lightBar = {
  "--color-surface": "#ffffff",
  "--color-elevated": "#eef2f7",
  "--color-foreground": "#0f172a",
  "--color-muted": "#64748b",
  "--color-outline": "#e2e8f0",
} as CSSProperties;

const chipClasses =
  "inline-flex min-h-11 items-center rounded-pill border px-5 text-sm font-medium transition-colors";

/**
 * URL-driven filters for /requests. Must render under <Suspense> because it
 * reads search params. Sets `data-pending` while results load so the list
 * (inside the same `group/requests`) can dim itself with pure CSS.
 */
export function BloodRequestFilters({ action }: { action?: ReactNode }) {
  const t = useT();
  const { lang } = useLocale();
  const f = t.requests.filters;
  const { filters, isPending, setFilter, setFilters } = useRequestFilters();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const districtOptions = useMemo(
    () =>
      DISTRICTS.map((d) => ({
        value: d.name,
        label: t.geo.districts[d.name],
        hint: t.geo.divisions[d.division],
      })),
    [t],
  );
  // Filters that live only in the extra panel, so its button can show that something is set there.
  const hidden = [filters.urgency === "normal", filters.needed === "3d", filters.status === "expired"].filter(
    Boolean,
  ).length;
  const allActive = !filters.urgency && !filters.needed && filters.status === "published";
  const chips = [
    {
      label: f.allActive,
      active: allActive,
      apply: () => setFilters({ urgency: "", needed: "", status: "" }),
    },
    {
      label: f.urgentOnly,
      active: filters.urgency === "urgent",
      apply: () => setFilter("urgency", filters.urgency === "urgent" ? "" : "urgent"),
    },
    {
      label: f.neededToday,
      active: filters.needed === "today",
      apply: () => setFilter("needed", filters.needed === "today" ? "" : "today"),
    },
    {
      label: f.thisWeek,
      active: filters.needed === "7d",
      apply: () => setFilter("needed", filters.needed === "7d" ? "" : "7d"),
    },
    {
      label: t.requests.status.fulfilled,
      active: filters.status === "fulfilled",
      apply: () => setFilter("status", filters.status === "fulfilled" ? "" : "fulfilled"),
    },
  ];

  return (
    // No overflow-hidden here: the district list has to be able to hang below the panel.
    <section
      aria-label={f.label}
      data-pending={isPending || undefined}
      className="relative rounded-[1.75rem] border border-outline/70 bg-card/60 shadow-card"
    >
      <WaveBackground />
      <div className="relative z-10 flex flex-col items-center gap-5 px-4 pt-6 pb-16 sm:px-8 sm:pt-8">
        <div
          style={lightBar}
          className="relative z-20 flex w-full flex-col gap-1 rounded-[1.5rem] bg-white p-2 text-slate-900 md:flex-row md:items-center md:rounded-pill"
        >
          <SearchBox value={filters.q ?? ""} onSearch={(q) => setFilter("q", q)} />
          <div className="md:w-40 md:border-l md:border-slate-200">
            <label htmlFor="filter-group" className="sr-only">
              {t.requests.bloodGroup}
            </label>
            <SelectMenu
              id="filter-group"
              className="border-transparent"
              value={filters.bloodGroup ?? ""}
              onValueChange={(value) => setFilter("bloodGroup", value)}
              options={[
                { value: "", label: f.anyGroup },
                ...BLOOD_GROUPS.map((group) => ({ value: group, label: group })),
              ]}
            />
          </div>
          <div className="md:w-52 md:border-l md:border-slate-200 [&_input]:border-transparent">
            <label htmlFor="filter-district" className="sr-only">
              {f.district}
            </label>
            <Combobox
              id="filter-district"
              value={filters.district ?? ""}
              onChange={(v) => setFilter("district", v)}
              options={districtOptions}
              placeholder={f.anyDistrict}
              clearable
            />
          </div>
        </div>

        <div className="flex flex-wrap justify-center gap-2">
          {chips.map((chip) => (
            <button
              key={chip.label}
              type="button"
              aria-pressed={chip.active}
              onClick={chip.apply}
              className={cn(
                chipClasses,
                chip.active
                  ? "border-brand-bright bg-brand-strong text-white"
                  : "border-outline bg-surface hover:border-muted",
              )}
            >
              {chip.label}
            </button>
          ))}
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setOpen((v) => !v)}
            className={cn(chipClasses, "gap-2 border-outline bg-surface hover:border-muted")}
          >
            <SlidersHorizontal className="size-4" aria-hidden="true" />
            {f.more}
            {hidden > 0 && (
              <span className="grid min-w-5 place-items-center rounded-pill bg-brand-strong px-1.5 text-xs leading-5 font-semibold">
                {formatNumber(hidden, lang)}
                <span className="sr-only"> {f.activeSr}</span>
              </span>
            )}
          </button>
        </div>

        <div id={panelId} className={cn(open ? "grid" : "hidden", "w-full gap-3 sm:grid-cols-3")}>
          <Field id="filter-urgency" label={f.urgency}>
            <SelectMenu
              id="filter-urgency"
              value={filters.urgency ?? ""}
              onValueChange={(value) => setFilter("urgency", value)}
              options={[
                { value: "", label: f.anyUrgency },
                { value: "urgent", label: t.requests.urgency.urgent },
                { value: "normal", label: t.requests.urgency.normal },
              ]}
            />
          </Field>
          <Field id="filter-status" label={f.status}>
            <SelectMenu
              id="filter-status"
              value={filters.status}
              onValueChange={(value) => setFilter("status", value)}
              options={[
                { value: "published", label: t.requests.status.published },
                { value: "fulfilled", label: t.requests.status.fulfilled },
                { value: "expired", label: t.requests.status.expired },
              ]}
            />
          </Field>
          <Field id="filter-needed" label={t.requests.neededBy}>
            <SelectMenu
              id="filter-needed"
              value={filters.needed ?? ""}
              onValueChange={(value) => setFilter("needed", value)}
              options={[
                { value: "", label: f.anyDate },
                { value: "today", label: t.requests.today },
                { value: "3d", label: f.nextThreeDays },
                { value: "7d", label: f.nextSevenDays },
              ]}
            />
          </Field>
        </div>

        {action}
      </div>

      <p aria-live="polite" className="sr-only">
        {isPending ? f.updatingResults : ""}
      </p>
    </section>
  );
}

/** Two layers of blood flowing along the bottom. Each path holds two periods, so sliding half loops. */
function WaveBackground() {
  const layers = [
    {
      path: "M0 40q150-45 300 0t300 0t300 0t300 0t300 0t300 0t300 0t300 0V110H0Z",
      color: "#8f0620",
      seconds: 14,
    },
    {
      path: "M0 66q150 40 300 0t300 0t300 0t300 0t300 0t300 0t300 0t300 0V110H0Z",
      color: "#d10f35",
      seconds: 9,
    },
  ];
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-[1.75rem]"
    >
      {layers.map((layer) => (
        <svg
          key={layer.color}
          viewBox="0 0 2400 110"
          preserveAspectRatio="none"
          className="absolute bottom-0 left-0 h-20 w-[200%] animate-wave opacity-60"
          style={{ animationDuration: `${layer.seconds}s` }}
        >
          <path d={layer.path} fill={layer.color} />
        </svg>
      ))}
    </div>
  );
}

function SearchBox({ value, onSearch }: { value: string; onSearch: (q: string) => void }) {
  const t = useT();
  const f = t.requests.filters;
  const [text, setText] = useState(value);
  const [synced, setSynced] = useState(value);
  const debounced = useDebounce(text, 350);

  // Follow URL changes made elsewhere (back/forward, links) without clobbering typing.
  if (value !== synced) {
    setSynced(value);
    if (value !== debounced.trim()) setText(value);
  }

  const search = useEffectEvent((next: string) => {
    if (next !== value) onSearch(next);
  });
  useEffect(() => {
    search(debounced.trim());
  }, [debounced]);

  return (
    <form
      role="search"
      className="relative flex min-w-0 flex-1 items-center gap-2 [&_input]:border-transparent"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim() !== value) onSearch(text.trim());
      }}
    >
      <label htmlFor="filter-search" className="sr-only">
        {f.search}
      </label>
      <Search
        className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted"
        aria-hidden="true"
      />
      {/* Responsive hint: a short phrase fits on phones, where the full one would be cut off. */}
      {!text && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-10 -translate-y-1/2 truncate text-muted/60"
        >
          <span className="sm:hidden">{f.searchShort}</span>
          <span className="hidden sm:inline">{f.searchHint}</span>
        </span>
      )}
      <Input
        id="filter-search"
        type="search"
        value={text}
        maxLength={60}
        onChange={(e) => setText(e.target.value)}
        placeholder=""
        autoComplete="off"
        enterKeyHint="search"
        className="pl-10"
      />
      <button
        type="submit"
        className="order-last grid size-11 shrink-0 place-items-center rounded-pill bg-brand-strong text-white transition-colors hover:bg-brand-strong-hover md:hidden"
      >
        <Search className="size-5" aria-hidden="true" />
        <span className="sr-only">{t.common.search}</span>
      </button>
    </form>
  );
}

export function BloodRequestFiltersSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col items-center gap-5 rounded-[1.75rem] border border-outline/70 bg-card/60 px-4 pt-6 pb-16 sm:px-8 sm:pt-8"
    >
      <Skeleton className="h-15 w-full rounded-pill" />
      <div className="flex flex-wrap justify-center gap-2">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-11 w-28 rounded-pill" />
        ))}
      </div>
      <Skeleton className="h-11 w-40 rounded-pill" />
    </div>
  );
}
