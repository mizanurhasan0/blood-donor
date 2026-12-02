"use client";

import { Bell, BellRing, CheckCheck, ClipboardCheck, MessageSquare, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useReducer, useRef, useState, useSyncExternalStore } from "react";
import { inboxHref, type InboxItem, type InboxSnapshot } from "@/features/notifications/inbox.types";
import { formatNumber, formatRelative, interpolate } from "@/lib/i18n/format";
import { LocalizedLink } from "@/lib/i18n/localized-link";
import { useLocale, useT } from "@/lib/i18n/locale-context";
import { localizedPath } from "@/lib/i18n/paths";
import { cn } from "@/lib/utils/cn";

const MAX_ITEMS = 20;
const FALLBACK_POLL_MS = 30_000;
const TOAST_MS = 8_000;
const MAX_TOASTS = 3;

type AlertPermission = NotificationPermission | "unsupported";

function readPermission(): AlertPermission {
  return typeof window !== "undefined" && "Notification" in window ? Notification.permission : "unsupported";
}

/** The browser's notification permission is an external value; follow it where the browser reports changes. */
function subscribeToPermission(onChange: () => void): () => void {
  let status: PermissionStatus | undefined;
  navigator.permissions
    ?.query({ name: "notifications" })
    .then((result) => {
      status = result;
      result.addEventListener("change", onChange);
    })
    .catch(() => undefined);
  return () => status?.removeEventListener("change", onChange);
}

type SnapshotResult = { result: "ok"; snapshot: InboxSnapshot } | { result: "unauthorized" | "error" };

/** Fetches the latest notifications. Pure: the caller decides what to do with the answer. */
async function fetchSnapshot(): Promise<SnapshotResult> {
  try {
    const response = await fetch("/api/notifications", { cache: "no-store" });
    if (response.status === 401) return { result: "unauthorized" };
    if (!response.ok) return { result: "error" };
    return { result: "ok", snapshot: (await response.json()) as InboxSnapshot };
  } catch {
    return { result: "error" };
  }
}

async function post(url: string, body: unknown): Promise<void> {
  await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    keepalive: true,
  }).catch(() => undefined);
}

/**
 * Header bell. Live updates arrive over Server-Sent Events; if the stream cannot stay open it
 * falls back to polling every 30 seconds. Each new notification also shows a pop-up on the page
 * and, once the person has allowed it, a desktop notification while the tab is in the background.
 */
export function NotificationBell() {
  const t = useT();
  const { lang } = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const seenRef = useRef(new Set<string>());

  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<InboxItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [toasts, setToasts] = useState<InboxItem[]>([]);
  const permission = useSyncExternalStore<AlertPermission>(
    subscribeToPermission,
    readPermission,
    () => "unsupported",
  );
  // Safari does not announce permission changes, so re-read it after the person answers the prompt.
  const [, refreshPermission] = useReducer((count: number) => count + 1, 0);

  const copy = t.inbox;
  const districtName = useCallback(
    (district: string) => (t.geo.districts as Record<string, string>)[district] ?? district,
    [t.geo.districts],
  );
  const titleOf = useCallback(
    (item: InboxItem) => {
      const titles = {
        request_submitted: copy.requestSubmitted,
        comment_received: copy.commentReceived,
        donor_submitted: copy.donorSubmitted,
        donor_approved: copy.donorApproved,
        donor_rejected: copy.donorRejected,
      };
      return interpolate(titles[item.type], { name: item.actorName });
    },
    [copy],
  );
  const bodyOf = useCallback(
    (item: InboxItem) => {
      if ((item.type === "comment_received" || item.type === "donor_rejected") && item.excerpt) {
        return item.excerpt;
      }
      const place = districtName(item.district);
      return item.hospitalName
        ? `${item.bloodGroup} · ${item.hospitalName}, ${place}`
        : `${item.bloodGroup} · ${place}`;
    },
    [districtName],
  );

  // --- Data -----------------------------------------------------------------

  const apply = useCallback((snapshot: InboxSnapshot) => {
    for (const item of snapshot.items) seenRef.current.add(item.id);
    setItems(snapshot.items.slice(0, MAX_ITEMS));
    setUnread(snapshot.unread);
    setStatus("ready");
  }, []);

  /** Re-reads the list and applies it. Used from event handlers (retry, tab becomes visible, polling). */
  const refresh = useCallback(async (): Promise<SnapshotResult["result"]> => {
    const answer = await fetchSnapshot();
    if (answer.result === "ok") apply(answer.snapshot);
    else if (answer.result === "error") setStatus((current) => (current === "ready" ? current : "error"));
    return answer.result;
  }, [apply]);

  const showAlert = useCallback(
    (item: InboxItem) => {
      setToasts((current) => [item, ...current.filter((x) => x.id !== item.id)].slice(0, MAX_TOASTS));
      window.setTimeout(() => setToasts((current) => current.filter((x) => x.id !== item.id)), TOAST_MS);
      if (readPermission() === "granted" && (document.hidden || !document.hasFocus())) {
        const alert = new Notification(titleOf(item), {
          body: bodyOf(item),
          tag: item.id,
          icon: "/icon.svg",
        });
        alert.onclick = () => {
          window.focus();
          window.location.href = localizedPath(lang, inboxHref(item));
          alert.close();
        };
      }
    },
    [bodyOf, lang, titleOf],
  );

  const receive = useCallback(
    (item: InboxItem, count: number) => {
      setUnread(count);
      if (seenRef.current.has(item.id)) return;
      seenRef.current.add(item.id);
      setItems((current) => [item, ...current].slice(0, MAX_ITEMS));
      showAlert(item);
    },
    [showAlert],
  );

  useEffect(() => {
    let source: EventSource | null = null;
    let timer: number | undefined;
    let stopped = false;

    const stop = () => {
      stopped = true;
      source?.close();
      if (timer) window.clearInterval(timer);
    };
    const startPolling = () => {
      if (timer || stopped) return;
      timer = window.setInterval(async () => {
        if ((await refresh()) === "unauthorized") stop();
      }, FALLBACK_POLL_MS);
    };
    const stopPolling = () => {
      if (timer) window.clearInterval(timer);
      timer = undefined;
    };

    void fetchSnapshot().then((answer) => {
      if (stopped) return;
      if (answer.result === "unauthorized") return stop();
      if (answer.result === "ok") apply(answer.snapshot);
      else setStatus("error");
      source = new EventSource("/api/notifications/stream");
      source.addEventListener("ready", stopPolling);
      source.addEventListener("notification", (event) => {
        const { item, unread: count } = JSON.parse((event as MessageEvent<string>).data) as {
          item: InboxItem;
          unread: number;
        };
        receive(item, count);
      });
      // While the browser is still retrying on its own (CONNECTING) nothing is needed;
      // only when it gives up (CLOSED) do we poll instead.
      source.onerror = () => {
        if (source?.readyState === EventSource.CLOSED) startPolling();
      };
    });

    const onVisible = () => {
      if (!document.hidden) void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      stop();
    };
  }, [apply, receive, refresh]);

  // --- Panel behaviour ------------------------------------------------------

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function markOneRead(item: InboxItem) {
    if (!item.read) {
      setItems((current) => current.map((x) => (x.id === item.id ? { ...x, read: true } : x)));
      setUnread((count) => Math.max(0, count - 1));
      void post("/api/notifications/read", { ids: [item.id] });
    }
    setToasts((current) => current.filter((x) => x.id !== item.id));
  }

  function handleOpen(item: InboxItem) {
    markOneRead(item);
    setOpen(false);
    // The queue is server-rendered: if we are already on it, refresh so the new request shows up.
    const queued = item.type === "request_submitted" || item.type === "donor_submitted";
    if (queued && pathname.endsWith("/admin/requests")) router.refresh();
  }

  function markAllRead() {
    setItems((current) => current.map((x) => ({ ...x, read: true })));
    setUnread(0);
    void post("/api/notifications/read", { all: true });
  }

  async function enableAlerts() {
    if (!("Notification" in window)) return;
    await Notification.requestPermission();
    refreshPermission();
  }

  const badge = unread > 99 ? "99+" : formatNumber(unread, lang);

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className={cn(
          "relative grid size-11 place-items-center rounded-pill border bg-surface/60 text-foreground transition-colors hover:border-info/50 hover:bg-elevated",
          open ? "border-info/50 bg-elevated" : "border-outline",
        )}
      >
        {unread > 0 ? (
          <BellRing className="size-5" aria-hidden="true" />
        ) : (
          <Bell className="size-5" aria-hidden="true" />
        )}
        {unread > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-1 -right-1 grid min-w-5 place-items-center rounded-pill bg-brand px-1 text-[0.7rem] leading-5 font-bold text-white ring-2 ring-background"
          >
            {badge}
          </span>
        )}
        <span className="sr-only">
          {copy.open}
          {unread > 0 && `, ${interpolate(copy.unreadLabel, { count: formatNumber(unread, lang) })}`}
        </span>
      </button>

      {open && (
        <div
          id={panelId}
          className="fixed inset-x-3 top-[4.25rem] z-50 animate-slide-in rounded-[1.25rem] border border-outline bg-surface shadow-popover sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-3 sm:w-96"
        >
          <div className="flex items-center justify-between gap-3 px-4 pt-3.5 pb-2">
            <h2 className="text-base font-semibold">{copy.title}</h2>
            {unread > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="flex items-center gap-1.5 rounded-button px-2 py-1 text-xs font-medium text-info transition-colors hover:bg-elevated"
              >
                <CheckCheck className="size-4" aria-hidden="true" />
                {copy.markAllRead}
              </button>
            )}
          </div>

          <div className="max-h-[26rem] overflow-y-auto px-2 pb-2">
            {status === "loading" && (
              <div className="flex flex-col gap-2 p-2" aria-busy="true">
                {[0, 1, 2].map((n) => (
                  <div key={n} className="h-16 animate-pulse rounded-xl bg-elevated" />
                ))}
              </div>
            )}
            {status === "error" && (
              <div className="flex flex-col items-center gap-2 px-4 py-8 text-center text-sm text-muted">
                <p>{copy.loadError}</p>
                <button
                  type="button"
                  onClick={() => void refresh()}
                  className="rounded-button px-3 py-1.5 font-medium text-info hover:bg-elevated"
                >
                  {copy.retry}
                </button>
              </div>
            )}
            {status === "ready" && items.length === 0 && (
              <div className="flex flex-col items-center gap-1 px-4 py-10 text-center">
                <Bell className="mb-2 size-8 text-muted" aria-hidden="true" />
                <p className="font-medium">{copy.empty}</p>
                <p className="text-sm text-muted">{copy.emptyHint}</p>
              </div>
            )}
            {status === "ready" && items.length > 0 && (
              <ul className="flex flex-col gap-1">
                {items.map((item) => (
                  <li key={item.id}>
                    <LocalizedLink
                      href={inboxHref(item)}
                      onClick={() => handleOpen(item)}
                      className={cn(
                        "flex gap-3 rounded-xl p-3 transition-colors hover:bg-elevated focus-visible:outline-2 focus-visible:outline-brand",
                        !item.read && "bg-info/8",
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 grid size-9 shrink-0 place-items-center rounded-full",
                          item.type === "request_submitted"
                            ? "bg-brand/15 text-brand-bright"
                            : "bg-info/15 text-info",
                        )}
                      >
                        {item.type === "request_submitted" ? (
                          <ClipboardCheck className="size-[1.125rem]" aria-hidden="true" />
                        ) : (
                          <MessageSquare className="size-[1.125rem]" aria-hidden="true" />
                        )}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="flex items-start justify-between gap-2">
                          <span
                            className={cn(
                              "text-sm leading-snug",
                              !item.read ? "font-semibold" : "font-medium",
                            )}
                          >
                            {titleOf(item)}
                          </span>
                          {!item.read && (
                            <span
                              className="mt-1.5 size-2 shrink-0 rounded-full bg-brand"
                              aria-hidden="true"
                            />
                          )}
                        </span>
                        <span className="line-clamp-2 text-sm text-muted">{bodyOf(item)}</span>
                        <span className="flex items-center gap-2 text-xs text-muted">
                          <time dateTime={item.createdAt}>{formatRelative(item.createdAt, lang)}</time>
                          {item.urgency === "urgent" && item.type === "request_submitted" && (
                            <span className="rounded-pill bg-brand/15 px-2 py-0.5 font-medium text-brand-bright">
                              {copy.urgent}
                            </span>
                          )}
                        </span>
                      </span>
                    </LocalizedLink>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {permission !== "unsupported" && (
            <div className="border-t border-outline/70 px-4 py-3 text-xs">
              {permission === "default" && (
                <button
                  type="button"
                  onClick={() => void enableAlerts()}
                  className="flex items-center gap-2 font-medium text-info hover:underline"
                >
                  <BellRing className="size-4" aria-hidden="true" />
                  {copy.enableAlerts}
                </button>
              )}
              {permission === "granted" && <p className="text-success">{copy.alertsOn}</p>}
              {permission === "denied" && <p className="text-muted">{copy.alertsBlocked}</p>}
            </div>
          )}
        </div>
      )}

      {/* Pop-up alerts for notifications that arrive while the page is open. */}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed right-3 bottom-4 z-60 flex w-[calc(100vw-1.5rem)] max-w-sm flex-col gap-2 sm:right-6 sm:bottom-6"
      >
        {toasts.map((item) => (
          <div
            key={item.id}
            className="pointer-events-auto flex animate-slide-in items-start gap-3 rounded-2xl border border-outline bg-surface p-3.5 shadow-popover"
          >
            <LocalizedLink
              href={inboxHref(item)}
              onClick={() => handleOpen(item)}
              className="flex min-w-0 flex-1 items-start gap-3 focus-visible:outline-2 focus-visible:outline-brand"
            >
              <span
                className={cn(
                  "grid size-9 shrink-0 place-items-center rounded-full",
                  item.type === "request_submitted"
                    ? "bg-brand/15 text-brand-bright"
                    : "bg-info/15 text-info",
                )}
              >
                {item.type === "request_submitted" ? (
                  <ClipboardCheck className="size-[1.125rem]" aria-hidden="true" />
                ) : (
                  <MessageSquare className="size-[1.125rem]" aria-hidden="true" />
                )}
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-sm leading-snug font-semibold">{titleOf(item)}</span>
                <span className="line-clamp-2 text-sm text-muted">{bodyOf(item)}</span>
              </span>
            </LocalizedLink>
            <button
              type="button"
              onClick={() => setToasts((current) => current.filter((x) => x.id !== item.id))}
              className="grid size-7 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-elevated hover:text-foreground"
            >
              <X className="size-4" aria-hidden="true" />
              <span className="sr-only">{copy.dismiss}</span>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
