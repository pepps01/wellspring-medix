import { connection } from "next/server";
import { SlotPicker } from "@/components/consult/SlotPicker";
import { getConsultSlots } from "@/lib/catalog";
import type { ConsultSlot } from "@/lib/types";

/** Loads open times at request time. Render inside <Suspense fallback={<SlotPickerSkeleton />}>. */
export async function ConsultSlots({ withTypes = false }: { withTypes?: boolean }) {
  await connection();
  let slots: ConsultSlot[];
  try {
    slots = await getConsultSlots();
  } catch {
    return (
      <p role="alert" className="rounded-2xl bg-blush p-4 text-muted">
        We can&apos;t load appointment times right now. Please refresh in a moment, or call the pharmacy to book.
      </p>
    );
  }
  return <SlotPicker slots={slots} withTypes={withTypes} />;
}

export function SlotPickerSkeleton({ withTypes = false }: { withTypes?: boolean }) {
  return (
    <div className="flex animate-pulse flex-col gap-5" aria-busy="true" aria-label="Loading appointment times">
      {withTypes && <div className="h-56 rounded-2xl bg-blush" />}
      <div className="h-20 rounded-[18px] bg-blush" />
      <div className="h-28 rounded-[14px] bg-blush" />
      <div className="h-14 rounded-full bg-petal" />
    </div>
  );
}
