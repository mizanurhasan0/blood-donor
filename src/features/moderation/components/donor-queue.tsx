import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { formatNumber, interpolate } from "@/lib/i18n/format";
import { getDictionary, getLocale } from "@/lib/i18n/server";
import { decrypt } from "@/lib/security/crypto";
import {
  findDonorsAwaitingApproval,
  findTelegramJoinDonors,
  findUsersByPhonePresence,
} from "@/features/users/user.repository";
import { DonorReviewActions } from "./donor-review-actions";
import { TelegramJoinActions } from "./telegram-join-actions";

/** Admin only (the page checks). Phone numbers are decrypted here and nowhere else for others. */
export async function DonorQueue() {
  const [t, lang, requests, withPhone, waiting] = await Promise.all([
    getDictionary(),
    getLocale(),
    findTelegramJoinDonors(),
    findUsersByPhonePresence(),
    findDonorsAwaitingApproval(),
  ]);
  const copy = t.moderation.telegram;
  const accounts = new Map<string, number>();
  for (const user of withPhone) {
    const phone = decrypt(user.donorProfile!.phone!);
    accounts.set(phone, (accounts.get(phone) ?? 0) + 1);
  }
  const members = new Map(
    requests
      .filter((u) => u.donorProfile!.telegramJoin!.status === "added" && u.donorProfile!.phone)
      .map((u) => [decrypt(u.donorProfile!.phone!), u.donorProfile!.fullName]),
  );
  const pending = requests.filter((u) => u.donorProfile!.telegramJoin!.status === "pending");

  const dt = t.moderation.donors;
  const numberLink = (phone: string) => (
    <a className="underline" href={`https://t.me/+88${phone}`} target="_blank" rel="noopener noreferrer">
      {phone}
    </a>
  );

  return (
    <div className="flex flex-col gap-10">
      <section aria-labelledby="donor-queue-title" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 id="donor-queue-title" className="text-lg font-semibold">
            {dt.title} <span className="font-normal text-muted">({formatNumber(waiting.length, lang)})</span>
          </h2>
          <p className="text-sm text-muted">{dt.howTo}</p>
        </div>
        {waiting.length === 0 ? (
          <EmptyState title={t.moderation.queue.allClear} description={dt.empty} />
        ) : (
          <ul className="grid gap-4 lg:grid-cols-2">
            {waiting.map((user) => {
              const profile = user.donorProfile!;
              const phone = profile.phone ? decrypt(profile.phone) : "";
              const reference = profile.telegramJoin?.reference
                ? decrypt(profile.telegramJoin.reference)
                : "";
              const voucher = members.get(reference);
              return (
                <li key={user._id.toHexString()}>
                  <Card className="flex h-full flex-col gap-3 p-5">
                    <div>
                      <h3 className="font-semibold">
                        {profile.fullName} · {profile.bloodGroup}
                      </h3>
                      <p className="text-sm break-all text-muted">
                        {t.geo.districts[profile.district]} · {user.email}
                      </p>
                    </div>
                    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                      <dt className="text-muted">{copy.number}</dt>
                      <dd>{phone ? numberLink(phone) : "—"}</dd>
                      <dt className="text-muted">{copy.reference}</dt>
                      <dd>{reference || copy.noReference}</dd>
                    </dl>
                    {reference && (
                      <p className={voucher ? "text-sm text-success" : "text-sm text-brand-bright"}>
                        {voucher
                          ? interpolate(copy.referenceMember, { name: voucher })
                          : copy.referenceUnknown}
                      </p>
                    )}
                    {(accounts.get(phone) ?? 0) > 1 && (
                      <p className="text-sm text-brand-bright">{copy.duplicate}</p>
                    )}
                    {profile.telegramJoin && <p className="text-sm text-info">{dt.wantsTelegram}</p>}
                    <DonorReviewActions userId={user._id.toHexString()} />
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <section aria-labelledby="queue-title" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 id="queue-title" className="text-lg font-semibold">
            {copy.title}{" "}
            <span className="font-normal text-muted">({formatNumber(pending.length, lang)})</span>
          </h2>
          <p className="text-sm text-muted">{copy.howTo}</p>
        </div>
        {pending.length === 0 ? (
          <EmptyState title={t.moderation.queue.allClear} description={copy.empty} />
        ) : (
          <ul className="grid gap-4 lg:grid-cols-2">
            {pending.map((user) => {
              const profile = user.donorProfile!;
              const phone = profile.phone ? decrypt(profile.phone) : "";
              const reference = profile.telegramJoin!.reference
                ? decrypt(profile.telegramJoin!.reference)
                : "";
              const voucher = members.get(reference);
              return (
                <li key={user._id.toHexString()}>
                  <Card className="flex h-full flex-col gap-3 p-5">
                    <div>
                      <h3 className="font-semibold">
                        {profile.fullName} · {profile.bloodGroup}
                      </h3>
                      <p className="text-sm break-all text-muted">
                        {t.geo.districts[profile.district]} · {user.email}
                      </p>
                    </div>
                    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                      <dt className="text-muted">{copy.number}</dt>
                      <dd>
                        <a
                          className="underline"
                          href={`https://t.me/+88${phone}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {phone}
                        </a>
                      </dd>
                      <dt className="text-muted">{copy.reference}</dt>
                      <dd>{reference || copy.noReference}</dd>
                    </dl>
                    {reference && (
                      <p className={voucher ? "text-sm text-success" : "text-sm text-brand-bright"}>
                        {voucher
                          ? interpolate(copy.referenceMember, { name: voucher })
                          : copy.referenceUnknown}
                      </p>
                    )}
                    {(accounts.get(phone) ?? 0) > 1 && (
                      <p className="text-sm text-brand-bright">{copy.duplicate}</p>
                    )}
                    <TelegramJoinActions userId={user._id.toHexString()} />
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
