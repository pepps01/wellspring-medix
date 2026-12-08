import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CheckIcon, StarIcon, UserPlusIcon } from "@/components/icons";
import { CopyCode } from "@/components/rewards/CopyCode";
import { RedeemButton } from "@/components/rewards/RedeemButton";
import { buttonClass } from "@/components/ui/button";
import { api } from "@/lib/api";
import { rewardTiers } from "@/lib/content";
import { getCurrentUser, getToken } from "@/lib/session";
import type { RewardsSummary } from "@/lib/types";

export const metadata: Metadata = {
  title: "Rewards & referrals",
  description: "Earn Wellspring Points on every order and refill, and get rewarded for inviting friends.",
};

const earn = [
  "Points every time a prescription is filled",
  "Bonus points when you join with a friend's code",
  "Points on shop orders — coming with online checkout",
];

export default function RewardsPage() {
  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-10 px-6 pt-12 pb-12">
      <header className="flex flex-col gap-3">
        <h1 className="text-[44px] leading-tight font-semibold tracking-tight text-ink">Wellspring Rewards</h1>
        <p className="max-w-xl text-lg text-muted">A thank-you for trusting us with your health. Free to join.</p>
      </header>
      <Suspense fallback={<RewardsSkeleton />}>
        <Rewards />
      </Suspense>
    </div>
  );
}

async function Rewards() {
  const user = await getCurrentUser();
  const token = await getToken();
  const data = user && token ? await api<RewardsSummary>("/rewards", { token }) : null;
  const tiers = data?.tiers ?? rewardTiers.map((t) => ({ ...t, unlocked: false }));
  const top = tiers[tiers.length - 1]?.points ?? 0;
  const points = data?.balance ?? 0;

  return (
    <>
      <section aria-labelledby="balance" className="grid gap-5 md:grid-cols-[1.2fr_1fr]">
        <div className="flex flex-col gap-6 rounded-[var(--radius-panel)] bg-ink p-8 text-white sm:p-10">
          {data ? (
            <>
              <div className="flex flex-col gap-1">
                <h2 id="balance" className="text-ink-soft">
                  Your balance
                </h2>
                <p className="text-5xl font-semibold">{points.toLocaleString("en-NG")} pts</p>
              </div>
              <div className="flex flex-col gap-2">
                <div
                  className="h-2.5 overflow-hidden rounded-full bg-white/15"
                  role="progressbar"
                  aria-label="Progress to top reward"
                  aria-valuemin={0}
                  aria-valuemax={top}
                  aria-valuenow={Math.min(points, top)}
                >
                  <div className="h-full rounded-full bg-magenta" style={{ width: `${Math.min(100, (points / top) * 100)}%` }} />
                </div>
                <p className="text-sm text-ink-soft">
                  {top - points > 0
                    ? `${(top - points).toLocaleString("en-NG")} pts to a free health check`
                    : "Top reward unlocked"}
                </p>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-start gap-3">
              <h2 id="balance" className="text-2xl font-semibold">
                Join free and start earning
              </h2>
              <p className="text-ink-soft">Sign in with your phone or email to see your points.</p>
              <Link href="/signin?next=/rewards" className={buttonClass("white")}>
                Sign in or join
              </Link>
            </div>
          )}
          <ul className="flex flex-col gap-2.5">
            {earn.map((e) => (
              <li key={e} className="flex items-center gap-3 text-[15px]">
                <CheckIcon size={18} className="shrink-0 text-cyan" /> {e}
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col gap-3 rounded-[var(--radius-panel)] bg-white p-8">
          <h2 className="text-xl font-semibold text-ink">Redeem</h2>
          <ul className="flex flex-col gap-3">
            {tiers.map((t) => (
              <li
                key={t.points}
                className={`flex items-center gap-4 rounded-2xl p-4 ${t.unlocked ? "bg-petal" : "bg-mist"}`}
              >
                <span
                  className={`flex size-11 shrink-0 items-center justify-center rounded-full ${
                    t.unlocked ? "bg-berry text-white" : "bg-white text-subtle"
                  }`}
                >
                  <StarIcon size={20} />
                </span>
                <span className="flex flex-1 flex-col">
                  <span className="font-semibold text-text">{t.reward}</span>
                  <span className="text-sm text-subtle">{t.points.toLocaleString("en-NG")} pts</span>
                </span>
                {t.unlocked ? (
                  <RedeemButton points={t.points} reward={t.reward} />
                ) : (
                  <span className="text-sm text-subtle">Locked</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section
        id="refer"
        aria-labelledby="refer-title"
        className="scroll-mt-28 rounded-[var(--radius-panel)] bg-rose p-8 sm:p-10"
      >
        <div className="flex max-w-2xl flex-col gap-4">
          <UserPlusIcon size={32} className="text-plum" />
          <h2 id="refer-title" className="text-[30px] font-semibold text-ink">
            Invite a friend, both get rewarded
          </h2>
          <p className="text-[17px] leading-relaxed text-[#5b2147]">
            Your friend gets 100 welcome points when they join with your code. You&apos;ll earn points on their first
            order once online ordering opens.
          </p>
          {data ? (
            <CopyCode code={data.referralCode} />
          ) : (
            <Link href="/signin?next=/rewards%23refer" className={buttonClass("ink", "md", "self-start")}>
              Sign in to get your code
            </Link>
          )}
          <Link href="/shop" className={buttonClass("outline", "md", "self-start")}>
            Visit the shop
          </Link>
        </div>
      </section>
    </>
  );
}

function RewardsSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-10" aria-busy="true" aria-label="Loading your rewards">
      <div className="grid gap-5 md:grid-cols-[1.2fr_1fr]">
        <div className="h-80 rounded-[var(--radius-panel)] bg-ink/80" />
        <div className="h-80 rounded-[var(--radius-panel)] bg-white" />
      </div>
      <div className="h-64 rounded-[var(--radius-panel)] bg-rose" />
    </div>
  );
}
