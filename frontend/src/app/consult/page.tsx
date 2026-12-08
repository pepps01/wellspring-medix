import type { Metadata } from "next";
import { Suspense } from "react";
import { ConsultSlots, SlotPickerSkeleton } from "@/components/consult/ConsultSlots";
import { ChatIcon, FileTextIcon, VideoIcon } from "@/components/icons";

export const metadata: Metadata = {
  title: "Wellness advice",
  description: "Book a pharmacist chat or a doctor video consult — and have any prescription filled by us.",
};

const how = [
  { icon: VideoIcon, title: "Video or in store", text: "Join from your phone or laptop — no app download needed." },
  { icon: FileTextIcon, title: "E-prescriptions filled here", text: "If you need medicine, it's sent straight to our pharmacy." },
  { icon: ChatIcon, title: "Follow-up messages", text: "Ask a question after your visit in secure chat." },
];

export default function ConsultPage() {
  return (
    <div className="mx-auto flex max-w-[1200px] flex-wrap items-start gap-10 px-6 pt-12 pb-12">
      <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-6">
        <span className="self-start rounded-full bg-petal px-3.5 py-1.5 text-sm font-semibold text-berry-dark">
          Wellness advice
        </span>
        <h1 className="text-[44px] leading-[1.05] font-semibold tracking-tight text-ink">
          Talk to someone who knows medicines
        </h1>
        <p className="text-lg leading-relaxed text-muted">
          Side effects, a new diagnosis, managing a long-term condition, or simply what to take for that cough — book a
          time that suits you.
        </p>
        <ul className="flex flex-col gap-5">
          {how.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-4">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-white text-blue">
                <Icon size={22} />
              </span>
              <span className="flex flex-col gap-0.5">
                <strong className="font-semibold text-ink">{title}</strong>
                <span className="text-[15px] leading-relaxed text-muted">{text}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="rounded-2xl bg-white p-4 text-[15px] text-muted">
          <strong className="text-ink">Not for emergencies.</strong> If you have chest pain, trouble breathing or heavy
          bleeding, call your local emergency number now.
        </p>
      </div>
      <div className="min-w-0 flex-[1.2_1_440px] rounded-[var(--radius-panel)] bg-white p-6 sm:p-8">
        <Suspense fallback={<SlotPickerSkeleton withTypes />}>
          <ConsultSlots withTypes />
        </Suspense>
      </div>
    </div>
  );
}
