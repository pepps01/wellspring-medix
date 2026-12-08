import type { Metadata } from "next";
import { Suspense } from "react";
import { SignInForm } from "@/components/auth/SignInForm";
import { ShieldCheckIcon } from "@/components/icons";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false },
};

export default function SignInPage() {
  return (
    <div className="mx-auto flex max-w-[1200px] flex-wrap items-start gap-10 px-6 pt-12 pb-16">
      <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-5">
        <h1 className="text-[44px] leading-[1.05] font-semibold tracking-tight text-ink">Welcome to Wellspring-Medix</h1>
        <p className="max-w-md text-lg leading-relaxed text-muted">
          Sign in to send prescriptions, book a pharmacist and collect your reward points.
        </p>
        <p className="flex max-w-md items-start gap-3 text-[15px] text-muted">
          <ShieldCheckIcon size={22} className="mt-0.5 shrink-0 text-berry-dark" />
          We&apos;ll send a one-time code. Your health details are only ever seen by you and our pharmacists.
        </p>
      </div>
      <div className="min-w-0 flex-[1_1_420px] rounded-[var(--radius-panel)] bg-white p-6 sm:p-8">
        <Suspense fallback={<div className="h-56 animate-pulse rounded-2xl bg-blush" aria-busy="true" />}>
          <SignInForm />
        </Suspense>
      </div>
    </div>
  );
}
