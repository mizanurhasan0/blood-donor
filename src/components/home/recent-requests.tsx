import { ArrowRight } from "lucide-react";
import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Container, SectionHeading } from "@/components/ui/container";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { RequestGrid } from "@/features/requests/components/blood-request-card";
import { HeroRequestCard } from "@/features/requests/components/hero-request-card";
import {
  HeroRequestCardSkeleton,
  MinimalRequestCard,
  MinimalRequestCardSkeleton,
} from "@/features/requests/components/minimal-request-card";
import { getHomeRequests } from "@/features/requests/request.queries";
import { LocalizedLink } from "@/lib/i18n/localized-link";
import { getDictionary } from "@/lib/i18n/server";

export async function RecentRequestsSection({ children }: { children: ReactNode }) {
  const { home: t } = await getDictionary();
  return (
    <Container className="flex flex-col gap-6 py-14 sm:py-16">
      <SectionHeading
        id="recent-requests"
        title={t.recentTitle}
        action={
          <LocalizedLink
            href="/requests"
            className="group inline-flex min-h-11 items-center gap-2 font-medium text-foreground transition-colors hover:text-brand-bright"
          >
            {t.viewAll}
            <ArrowRight
              className="size-5 text-brand-bright transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </LocalizedLink>
        }
      />
      {children}
    </Container>
  );
}

export async function RecentRequests() {
  await connection();
  const { home: t } = await getDictionary();
  let home: Awaited<ReturnType<typeof getHomeRequests>>;
  try {
    home = await getHomeRequests();
  } catch (error) {
    unstable_rethrow(error);
    console.error("[home] recent requests unavailable", error);
    return <ErrorState title={t.recentErrorTitle} description={t.recentErrorBody} />;
  }
  if (!home.hero) {
    return (
      <EmptyState
        title={t.recentEmptyTitle}
        description={t.recentEmptyBody}
        action={<ButtonLink href="/request/new">{t.postBloodRequest}</ButtonLink>}
      />
    );
  }
  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <HeroRequestCard request={home.hero} />
      {home.more.length > 0 && (
        <RequestGrid columns={2}>
          {home.more.map((request) => (
            <MinimalRequestCard key={request.id} request={request} />
          ))}
        </RequestGrid>
      )}
    </div>
  );
}

export function RecentRequestsSkeleton() {
  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <HeroRequestCardSkeleton />
      <RequestGrid columns={2}>
        {Array.from({ length: 4 }, (_, i) => (
          <MinimalRequestCardSkeleton key={i} />
        ))}
      </RequestGrid>
    </div>
  );
}
