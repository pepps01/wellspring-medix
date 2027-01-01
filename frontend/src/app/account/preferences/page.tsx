import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { setMarketingOptIn } from "@/actions/marketing";
import { ActionForm } from "@/components/admin/ActionForm";
import { buttonClass } from "@/components/ui/button";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Preferences", robots: { index: false } };

export default function PreferencesPage() {
  return (
    <div className="mx-auto flex max-w-[640px] flex-col gap-6 px-6 pt-12 pb-16">
      <h1 className="text-[40px] leading-tight font-semibold tracking-tight text-ink">Preferences</h1>
      <Suspense fallback={<div className="h-48 animate-pulse rounded-[26px] bg-blush" aria-busy="true" />}>
        <PreferencesForm />
      </Suspense>
      <Link href="/account" className={buttonClass("outline")}>
        Back to my account
      </Link>
    </div>
  );
}

async function PreferencesForm() {
  const { user } = await requireSession("/account/preferences");
  return (
    <section className="flex flex-col gap-4 rounded-[26px] bg-white p-6">
      <h2 className="text-lg font-semibold text-ink">Offers and news</h2>
      <p className="text-[15px] leading-relaxed text-muted">
        We&apos;d like to send you occasional news, health tips and offers by email, including birthday and seasonal
        bonuses in loyalty points. We only send these if you agree. You can change your mind at any time.
      </p>
      <ActionForm action={setMarketingOptIn} submitLabel="Save preferences">
        <label className="flex items-start gap-3 rounded-2xl border border-line p-4 has-[:checked]:border-berry">
          <input name="optIn" type="checkbox" defaultChecked={user.marketingOptIn === true} className="mt-1 size-5 accent-berry" />
          <span className="text-[15px] text-text">Yes, send me offers, news and loyalty bonuses by email.</span>
        </label>
      </ActionForm>
    </section>
  );
}
