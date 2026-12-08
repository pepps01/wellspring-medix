"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { bookConsult } from "@/actions/consult";
import { CheckIcon } from "@/components/icons";
import { buttonClass } from "@/components/ui/button";
import { consultTypes } from "@/lib/content";
import { dayKey, dayParts, formatTime } from "@/lib/format";
import type { ConsultSlot, ConsultType } from "@/lib/types";

type Props = {
  /** Open slots from the API, soonest first. */
  slots: ConsultSlot[];
  /** Show the consult-type choice (full booking page) or just day + time (teaser). */
  withTypes?: boolean;
};

export function SlotPicker({ slots, withTypes = false }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();

  const firstWithSlots = consultTypes.find((t) => slots.some((s) => s.type === t.id))?.id ?? "pharmacist";
  const [typeId, setTypeId] = useState<ConsultType>(firstWithSlots);
  const [day, setDay] = useState<string | null>(null);
  const [slotId, setSlotId] = useState<string | null>(null);
  const [booked, setBooked] = useState<ConsultSlot | null>(null);
  const [error, setError] = useState<string | null>(null);

  const days = useMemo(() => {
    const byDay = new Map<string, ConsultSlot[]>();
    for (const s of slots) {
      if (s.type !== typeId) continue;
      const key = dayKey(s.startsAt);
      byDay.set(key, [...(byDay.get(key) ?? []), s]);
    }
    return [...byDay.entries()].map(([key, list]) => ({ key, list, ...dayParts(list[0].startsAt) }));
  }, [slots, typeId]);

  const current = days.find((d) => d.key === day) ?? days[0];
  // After a refresh the chosen slot may have gone; treat it as unselected.
  const slot = current?.list.find((s) => s.id === slotId) ?? null;
  const type = consultTypes.find((t) => t.id === typeId) ?? consultTypes[0];

  function book() {
    if (!slot) return;
    setError(null);
    startTransition(async () => {
      const result = await bookConsult(slot.id);
      if (result.ok) {
        setBooked(slot);
        router.refresh();
      } else if (result.signIn) {
        router.push(`/signin?next=${encodeURIComponent(pathname)}`);
      } else {
        setError(result.error);
        setSlotId(null);
        router.refresh(); // someone else may have taken it: reload open times
      }
    });
  }

  if (booked) {
    const parts = dayParts(booked.startsAt);
    return (
      <div role="status" className="flex flex-col items-start gap-4 rounded-[var(--radius-card)] bg-petal p-6">
        <span className="flex size-12 items-center justify-center rounded-full bg-berry text-white">
          <CheckIcon />
        </span>
        <p className="text-2xl font-semibold text-ink">You&apos;re booked</p>
        <p className="text-[17px] leading-relaxed text-muted">
          {type.name} with {booked.provider.name} on {parts.weekday} {parts.day} {parts.month} at{" "}
          {formatTime(booked.startsAt)}. You can see or cancel it in your account.
        </p>
        <div className="flex flex-wrap gap-2">
          <Link href="/account" className={buttonClass("ink")}>
            Go to my account
          </Link>
          <button
            type="button"
            className={buttonClass("outline")}
            onClick={() => {
              setBooked(null);
              setSlotId(null);
            }}
          >
            Book another time
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        book();
      }}
    >
      {withTypes && (
        <fieldset className="flex flex-col gap-2.5">
          <legend className="mb-2.5 text-sm font-semibold tracking-wide text-ink uppercase">Type of visit</legend>
          {consultTypes.map((t) => {
            const available = slots.some((s) => s.type === t.id);
            return (
              <label
                key={t.id}
                className={`flex items-center gap-4 rounded-2xl border p-4 transition-colors ${
                  !available
                    ? "cursor-not-allowed border-line bg-white opacity-60"
                    : typeId === t.id
                      ? "cursor-pointer border-berry bg-petal"
                      : "cursor-pointer border-line bg-white hover:border-berry"
                }`}
              >
                <input
                  type="radio"
                  name="type"
                  value={t.id}
                  checked={typeId === t.id}
                  disabled={!available}
                  onChange={() => {
                    setTypeId(t.id);
                    setDay(null);
                    setSlotId(null);
                  }}
                  className="size-5 accent-berry"
                />
                <span className="flex flex-col">
                  <span className="font-semibold text-text">{t.name}</span>
                  <span className="text-sm text-subtle">{available ? t.detail : "No times this week"}</span>
                </span>
              </label>
            );
          })}
        </fieldset>
      )}

      {days.length === 0 ? (
        <p className="rounded-2xl bg-blush p-4 text-muted">
          No open times this week. Call the pharmacy or check back tomorrow — new times are added daily.
        </p>
      ) : (
        <>
          <fieldset>
            <legend className="mb-2.5 text-sm font-semibold tracking-wide text-ink uppercase">Day</legend>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(4rem,1fr))] gap-2">
              {days.map((d) => {
                const selected = d.key === current?.key;
                return (
                  <button
                    key={d.key}
                    type="button"
                    aria-pressed={selected}
                    aria-label={`${d.weekday} ${d.day} ${d.month}, ${d.list.length} times available`}
                    onClick={() => {
                      setDay(d.key);
                      setSlotId(null);
                    }}
                    className={`flex flex-col items-center rounded-[18px] py-3 text-sm transition-colors ${
                      selected ? "bg-ink text-ink-soft" : "bg-blush text-subtle hover:bg-petal"
                    }`}
                  >
                    {d.weekday}
                    <span className={`text-lg font-semibold ${selected ? "text-white" : "text-text"}`}>{d.day}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-2.5 text-sm font-semibold tracking-wide text-ink uppercase">Time</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {current?.list.map((s) => {
                const selected = s.id === slot?.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setSlotId(s.id)}
                    className={`min-h-12 rounded-[14px] font-medium transition-colors ${
                      selected
                        ? "border-2 border-berry bg-petal font-semibold text-berry-dark"
                        : "border border-line bg-white text-text hover:border-berry"
                    }`}
                  >
                    {formatTime(s.startsAt)}
                  </button>
                );
              })}
            </div>
          </fieldset>
        </>
      )}

      {error && (
        <p role="alert" className="text-sm font-medium text-berry-dark">
          {error}
        </p>
      )}

      <button type="submit" disabled={!slot || pending} className={buttonClass("primary", "lg", "w-full")}>
        {pending
          ? "Booking…"
          : slot && current
            ? `Book ${current.weekday} ${current.day}, ${formatTime(slot.startsAt)}`
            : "Choose a time"}
      </button>
    </form>
  );
}
