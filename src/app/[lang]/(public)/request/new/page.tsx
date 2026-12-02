import type { Metadata } from "next";
import { Suspense } from "react";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { Skeleton } from "@/components/ui/skeleton";
import { SignInPrompt } from "@/features/auth/components/sign-in-prompt";
import { getViewer } from "@/features/auth/viewer";
import { BloodRequestForm } from "@/features/requests/components/blood-request-form";
import { BloodCells } from "@/features/requests/components/blood-cells";
import { localeAlternates, localizedPath } from "@/lib/i18n/paths";
import { getDictionary, getLocale } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getDictionary();
  const lang = await getLocale();
  return {
    title: t.requestForm.pageTitle,
    description: t.requestForm.metaDescription,
    alternates: localeAlternates(lang, "/request/new"),
    robots: { index: false, follow: true },
  };
}

export default async function NewRequestPage() {
  const t = await getDictionary();
  return (
    <Container className="max-w-3xl pt-2 pb-10 sm:pb-14">
      <PageBanner />
      <Suspense fallback={<FormSkeleton label={t.requestForm.loading} />}>
        <RequestFormGate />
      </Suspense>
    </Container>
  );
}

/** Page heading over drifting blood cells that react to the pointer. */
async function PageBanner() {
  const t = await getDictionary();
  const copy = t.requestForm.hero;
  return (
    <header className="relative isolate mb-8 cursor-grab touch-pan-y overflow-hidden rounded-[1.75rem] border border-rose-900/60 bg-[#17040c] text-white select-none">
      <BloodCells />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-linear-to-r from-[#17040c]/90 from-25% to-transparent to-70%"
      />
      <div className="pointer-events-none relative flex min-h-56 flex-col justify-center gap-3 px-6 py-8 sm:min-h-64 sm:px-8">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          {copy.title} <span className="block text-rose-400">{copy.accent}</span>
        </h1>
        <p className="text-slate-200">{copy.line}</p>
      </div>
    </header>
  );
}

async function RequestFormGate() {
  const viewer = await getViewer();
  if (!viewer) {
    const t = await getDictionary();
    const lang = await getLocale();
    return (
      <SignInPrompt
        title={t.requestForm.signIn.title}
        description={t.requestForm.signIn.description}
        callbackUrl={localizedPath(lang, "/request/new")}
      />
    );
  }
  return <BloodRequestForm viewerName={viewer.name} />;
}

function FormSkeleton({ label }: { label: string }) {
  return (
    <div className="flex flex-col gap-6">
      <span className="sr-only" role="status">
        {label}
      </span>
      <Skeleton className="h-5 w-64 max-w-full" />
      <Card className="flex flex-col gap-5 p-5 sm:p-6">
        <Skeleton className="h-6 w-36" />
        <div className="grid grid-cols-4 gap-2 sm:gap-3">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Skeleton className="h-11" />
          <Skeleton className="h-11" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      </Card>
      <Card className="flex flex-col gap-5 p-5 sm:p-6">
        <Skeleton className="h-6 w-44" />
        <Skeleton className="h-11" />
        <div className="grid gap-5 sm:grid-cols-2">
          <Skeleton className="h-11" />
          <Skeleton className="h-11" />
        </div>
      </Card>
    </div>
  );
}
