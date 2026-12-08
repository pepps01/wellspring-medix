import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChatIcon, ClockIcon, FileUploadIcon, ShieldCheckIcon } from "@/components/icons";
import { UploadForm } from "@/components/prescriptions/UploadForm";
import { buttonClass } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Prescriptions & refills",
  description: "Upload a prescription, request a refill, and let a pharmacist take care of the rest.",
};

const reassurances = [
  { icon: ShieldCheckIcon, title: "Checked by a pharmacist", text: "Dose, interactions and allergies reviewed before anything is dispensed." },
  { icon: ClockIcon, title: "Refill reminders", text: "We nudge you before you run out, so there's no gap in treatment." },
  { icon: ChatIcon, title: "Questions answered", text: "Message the pharmacist about your prescription at any step." },
];

export default function PrescriptionsPage() {
  return (
    <div className="mx-auto flex max-w-[1200px] flex-wrap items-start gap-10 px-6 pt-12 pb-12">
      <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-6 lg:sticky lg:top-28">
        <span className="self-start rounded-full bg-petal px-3.5 py-1.5 text-sm font-semibold text-berry-dark">
          Prescriptions &amp; refills
        </span>
        <h1 className="text-[44px] leading-[1.05] font-semibold tracking-tight text-ink">
          Send us your prescription. We&apos;ll handle the rest.
        </h1>
        <p className="text-lg leading-relaxed text-muted">
          Upload a photo or PDF from your doctor. For a repeat medicine, upload your last prescription and tell us
          it&apos;s a refill.
        </p>
        <ul className="flex flex-col gap-5">
          {reassurances.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-4">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-white text-berry-dark">
                <Icon size={22} />
              </span>
              <span className="flex flex-col gap-0.5">
                <strong className="font-semibold text-ink">{title}</strong>
                <span className="text-[15px] leading-relaxed text-muted">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="min-w-0 flex-[1.4_1_480px]">
        <Suspense fallback={<div className="h-[640px] animate-pulse rounded-[var(--radius-panel)] bg-white" aria-busy="true" />}>
          <Upload />
        </Suspense>
      </div>
    </div>
  );
}

/** Uploads are tied to the patient's account, so guests sign in first. */
async function Upload() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <div className="flex flex-col items-start gap-4 rounded-[var(--radius-panel)] bg-white p-8">
        <span className="flex size-12 items-center justify-center rounded-full bg-petal text-berry-dark">
          <FileUploadIcon />
        </span>
        <h2 className="text-[28px] font-semibold text-ink">Sign in to send a prescription</h2>
        <p className="text-[17px] leading-relaxed text-muted">
          We&apos;ll keep it safely in your account so you can follow every step and reorder in one tap. It only takes a
          code to your phone or email.
        </p>
        <Link href="/signin?next=/prescriptions" className={buttonClass("primary", "lg")}>
          Sign in or create an account
        </Link>
      </div>
    );
  }
  const name = [user.firstName, user.lastName].filter(Boolean).join(" ");
  return <UploadForm defaultName={name} defaultPhone={user.phone ?? ""} />;
}
