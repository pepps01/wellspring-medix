import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LogoMark } from "@/components/brand/Logo";
import { ConsultSlots, SlotPickerSkeleton } from "@/components/consult/ConsultSlots";
import {
  ChatIcon,
  FileUploadIcon,
  ShieldCheckIcon,
  StarIcon,
  TruckIcon,
  UserPlusIcon,
} from "@/components/icons";
import { CategoryCard } from "@/components/shop/CategoryCard";
import { buttonClass } from "@/components/ui/button";
import { getCategories } from "@/lib/catalog";

const promises = [
  { icon: ShieldCheckIcon, title: "Pharmacist-checked", text: "Every prescription reviewed for dose and interactions." },
  { icon: TruckIcon, title: "Delivered to your door", text: "Track your rider live, with fees shown up front." },
  { icon: ChatIcon, title: "Advice when you need it", text: "Chat or video with a pharmacist — no queue." },
];

const steps = [
  { title: "Upload", text: "Snap a photo or attach a PDF of your prescription." },
  { title: "We review", text: "A pharmacist checks it and messages you if anything needs a chat." },
  { title: "Collect or delivered", text: "Pick up in store or follow your rider to the door." },
];

export const metadata: Metadata = {
  title: "Online pharmacy in Surulere, Lagos",
  description:
    "Buy medicines, vitamins and health devices online. Upload your prescription for pharmacist review, book a pharmacist or doctor, and pay on pickup or delivery in Surulere, Lagos.",
  alternates: { canonical: "/" },
};

export default async function Home() {
  const categories = await getCategories();
  return (
    <>
      {/* Hero */}
      <section className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-12 px-6 pt-12 pb-18 sm:pt-16">
        <div className="flex min-w-0 flex-[1_1_460px] flex-col gap-6">
          <h1 className="text-[44px] leading-[1.03] font-semibold tracking-[-0.03em] text-ink sm:text-[64px]">
            Care that feels <span className="text-berry">personal</span>, and arrives fast.
          </h1>
          <p className="max-w-[500px] text-xl leading-relaxed text-muted">
            Real pharmacists who know your name. Prescriptions, everyday wellness and honest advice — in store, online
            or at your door.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/prescriptions" className={buttonClass("ink", "lg")}>
              Refill a prescription
            </Link>
            <Link href="/consult" className={buttonClass("outline", "lg")}>
              Talk to a pharmacist
            </Link>
          </div>
        </div>

        <div className="relative min-h-[400px] min-w-0 flex-[1_1_400px] sm:min-h-[460px]" aria-hidden="true">
          <div className="absolute inset-y-0 right-0 left-6 flex items-center justify-center overflow-hidden rounded-[40px] bg-rose sm:left-10">
            <div className="absolute -top-10 -left-10 size-48 rounded-full bg-petal" />
            <div className="absolute -right-12 -bottom-16 size-64 rounded-full bg-lilac" />
            <div className="relative">
              <LogoMark size={180} gapColor="#FBD9E8" />
            </div>
          </div>
          <div className="absolute bottom-12 left-0 flex max-w-[290px] items-center gap-3 rounded-[22px] bg-white px-4.5 py-4 shadow-[var(--shadow-float)]">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-sky text-blue">
              <ChatIcon size={22} />
            </span>
            <span className="flex flex-col gap-0.5">
              <strong className="text-[15px]">Your refill is ready</strong>
              <span className="text-[13px] text-subtle">Pharmacist Tolu · just now</span>
            </span>
          </div>
          <div className="absolute top-7 right-5 flex flex-col gap-0.5 rounded-[22px] bg-ink px-4.5 py-3.5 text-white">
            <span className="text-xs text-ink-soft">Wellspring Points</span>
            <strong className="text-[22px] font-semibold">+120 pts</strong>
          </div>
        </div>
      </section>

      {/* Promises */}
      <section aria-label="Why Wellspring-Medix" className="mx-auto max-w-[1200px] px-6 pb-18">
        <ul className="grid gap-4 rounded-[var(--radius-panel)] bg-white p-6 sm:grid-cols-3 sm:p-8">
          {promises.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-petal text-berry-dark">
                <Icon />
              </span>
              <span className="flex flex-col gap-1">
                <strong className="text-[17px] font-semibold text-ink">{title}</strong>
                <span className="text-[15px] leading-relaxed text-muted">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* Categories */}
      <section className="mx-auto flex max-w-[1200px] flex-col gap-6 px-6 pb-18">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-[34px] font-semibold text-ink">How can we help today?</h2>
          <Link href="/shop" className="font-semibold text-berry-dark hover:text-ink">
            Browse the shop →
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
          {categories.map((c) => (
            <CategoryCard key={c.slug} category={c} />
          ))}
        </div>
      </section>

      {/* Refill steps */}
      <section className="mx-auto max-w-[1200px] px-6 pb-18">
        <div className="flex flex-col gap-10 rounded-[var(--radius-panel)] bg-ink p-8 text-white sm:p-12">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="max-w-lg text-[34px] leading-tight font-semibold">Refills in three gentle steps</h2>
            <Link href="/prescriptions" className={buttonClass("white")}>
              <FileUploadIcon size={20} /> Upload prescription
            </Link>
          </div>
          <ol className="grid gap-8 sm:grid-cols-3">
            {steps.map((s, i) => (
              <li key={s.title} className="flex flex-col gap-3">
                <span
                  className={`flex size-11 items-center justify-center rounded-full font-semibold ${
                    i === 2 ? "bg-magenta text-white" : "bg-cyan text-ink"
                  }`}
                >
                  {i + 1}
                </span>
                <strong className="text-xl font-semibold">{s.title}</strong>
                <span className="leading-relaxed text-ink-soft">{s.text}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Consult */}
      <section id="consult" className="mx-auto max-w-[1200px] px-6 pb-18">
        <div className="flex flex-wrap items-center gap-10 rounded-[var(--radius-panel)] bg-white p-8 sm:p-10">
          <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-4">
            <span className="self-start rounded-full bg-petal px-3.5 py-1.5 text-sm font-semibold text-berry-dark">
              Wellness advice
            </span>
            <h2 className="text-[38px] leading-[1.1] font-semibold text-ink">
              Book 15 minutes with a pharmacist or doctor
            </h2>
            <p className="text-lg leading-relaxed text-muted">
              Video or in store. Ask about side effects, a new diagnosis, or what to take for that cough.
            </p>
            <Link href="/consult" className="self-start font-semibold text-berry-dark hover:text-ink">
              See all visit types →
            </Link>
          </div>
          <div className="min-w-0 flex-[1_1_400px]">
            <Suspense fallback={<SlotPickerSkeleton />}>
              <ConsultSlots />
            </Suspense>
          </div>
        </div>
      </section>

      {/* Rewards + referral */}
      <section className="mx-auto grid max-w-[1200px] gap-5 px-6 pb-12 md:grid-cols-2">
        <div className="flex flex-col items-start gap-3.5 rounded-[32px] bg-ink p-9 text-white">
          <StarIcon size={32} className="text-cyan" />
          <h2 className="text-[28px] font-semibold">Wellspring Rewards</h2>
          <p className="text-[17px] leading-relaxed text-ink-soft">
            Earn points on every purchase and refill. Redeem for discounts, free delivery and health checks.
          </p>
          <Link href="/rewards" className={buttonClass("white")}>
            Join free
          </Link>
        </div>
        <div className="flex flex-col items-start gap-3.5 rounded-[32px] bg-rose p-9">
          <UserPlusIcon size={32} className="text-plum" />
          <h2 className="text-[28px] font-semibold text-ink">Invite a friend, both get rewarded</h2>
          <p className="text-[17px] leading-relaxed text-[#5b2147]">
            Share your code — when they place a first order you each earn bonus points.
          </p>
          <Link href="/rewards#refer" className={buttonClass("ink")}>
            Get my code
          </Link>
        </div>
      </section>
    </>
  );
}
