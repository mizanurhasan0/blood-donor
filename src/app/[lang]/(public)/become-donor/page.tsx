import type { Metadata } from "next";
import { Suspense } from "react";
import { buttonClasses, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { Skeleton } from "@/components/ui/skeleton";
import { SafetyNotice } from "@/components/shared/safety-notice";
import { SignInPrompt } from "@/features/auth/components/sign-in-prompt";
import { getViewer } from "@/features/auth/viewer";
import { ApprovalNotice } from "@/features/donors/components/approval-notice";
import { DonationFlow } from "@/features/donors/components/donation-flow";
import { DonorRegistrationForm } from "@/features/donors/components/donor-registration-form";
import { TelegramJoinCard } from "@/features/donors/components/telegram-join-card";
import { SITE } from "@/lib/constants/site";
import { LOCALE_TAG } from "@/lib/i18n/config";
import { localeAlternates, localizedPath } from "@/lib/i18n/paths";
import { getDictionary, getLocale } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getDictionary();
  const lang = await getLocale();
  const { metaTitle, metaDescription } = t.donor.becomeDonor;
  return {
    title: metaTitle,
    description: metaDescription,
    alternates: localeAlternates(lang, "/become-donor"),
    openGraph: {
      type: "website",
      siteName: SITE.name,
      locale: LOCALE_TAG[lang].replace("-", "_"),
      url: localizedPath(lang, "/become-donor"),
      title: metaTitle,
      description: metaDescription,
    },
  };
}

async function DonorArea() {
  const viewer = await getViewer();
  const t = await getDictionary();
  const lang = await getLocale();
  if (!viewer) {
    return (
      <SignInPrompt
        title={t.donor.becomeDonor.signInTitle}
        description={t.donor.becomeDonor.signInText}
        callbackUrl={localizedPath(lang, "/become-donor")}
      />
    );
  }
  if (viewer.donor && viewer.donor.approval !== "approved") {
    return (
      <div className="flex flex-col gap-4">
        <ApprovalNotice donor={viewer.donor} />
        <ButtonLink href="/account" variant="secondary" className="self-start">
          {t.donor.form.manageProfile}
        </ButtonLink>
      </div>
    );
  }
  return (
    <DonorRegistrationForm
      initialValues={{ fullName: viewer.name }}
      registered={viewer.donor !== null}
      telegram={
        <TelegramJoinCard
          linked={viewer.donor?.telegramLinked ?? false}
          isDonor={viewer.donor !== null}
          joinStatus={viewer.donor?.telegramJoin ?? null}
        />
      }
    />
  );
}

function DonorAreaSkeleton() {
  return (
    <Card aria-hidden="true" className="flex flex-col gap-6 p-5 sm:p-8">
      <Skeleton className="h-6 w-48" />
      <Skeleton className="h-11 w-full" />
      <div className="grid grid-cols-4 gap-2">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-12" />
        ))}
      </div>
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="ml-auto h-12 w-44 rounded-pill" />
    </Card>
  );
}

export default async function BecomeDonorPage() {
  const t = await getDictionary();
  const copy = t.donor.becomeDonor;

  return (
    <>
      <section className="border-b border-outline/60">
        <Container className="pt-2 pb-10 sm:pb-12">
          <header
            className="grid items-center overflow-hidden rounded-[1.75rem] border border-rose-900/60 text-white lg:grid-cols-[2fr_3fr]"
            style={{ background: "radial-gradient(circle at 75% 45%, #5a1026, #120a14 65%)" }}
          >
            <div className="flex animate-fade-up flex-col items-start gap-6 px-6 pt-8 sm:px-10 lg:py-8">
              <h1 className="text-4xl font-bold tracking-tight text-balance sm:text-5xl">
                {copy.heroTitle} <span className="block text-rose-400">{copy.heroHighlight}</span>
              </h1>
              <a href="#donor-area" className={buttonClasses("primary", "lg")}>
                {copy.heroCta}
              </a>
              <p className="text-sm text-slate-300">{copy.heroNote}</p>
            </div>
            <DonationFlow className="mx-auto h-auto max-h-96 w-full py-4" />
          </header>
        </Container>
      </section>

      <Container className="grid gap-8 py-10 sm:py-14 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div id="donor-area" className="min-w-0 scroll-mt-24">
          <Suspense fallback={<DonorAreaSkeleton />}>
            <DonorArea />
          </Suspense>
        </div>
        <aside className="flex flex-col gap-4 lg:sticky lg:top-28">
          <Card className="flex flex-col gap-3 p-5">
            <h2 className="font-semibold">{copy.storedTitle}</h2>
            <ul className="flex flex-col gap-2.5 text-sm text-muted">
              {copy.storedItems.map(({ item, why }) => (
                <li key={item}>
                  <span className="font-medium text-foreground">{item}</span> {why}
                </li>
              ))}
            </ul>
            <p className="text-sm text-muted">{copy.storedNote}</p>
          </Card>
          <SafetyNotice />
        </aside>
      </Container>
    </>
  );
}
