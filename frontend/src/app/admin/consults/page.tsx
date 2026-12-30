import type { Metadata } from "next";
import { Suspense } from "react";
import { createSlot } from "@/actions/admin";
import { AdminLoading } from "@/components/admin/AdminLoading";
import { ActionForm } from "@/components/admin/ActionForm";
import { cardClass, inputClass, labelClass } from "@/components/admin/classes";
import { api } from "@/lib/api";
import { consultTypes } from "@/lib/content";
import { formatDayTime } from "@/lib/format";
import { requireStaff } from "@/lib/staff";
import type { ConsultSlot } from "@/lib/types";

export const metadata: Metadata = { title: "Consults", robots: { index: false } };

export default function ConsultsPage() {
  return (
    <Suspense fallback={<AdminLoading />}>
      <ConsultsContent />
    </Suspense>
  );
}

async function ConsultsContent() {
  const { token } = await requireStaff("/admin/consults");
  const [{ providers }, { slots }] = await Promise.all([
    api<{ providers: { id: string; name: string; role: string }[] }>("/admin/providers", { token }),
    api<{ slots: ConsultSlot[] }>("/consults/slots?days=14", { token }),
  ]);

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1fr_1.2fr]">
      <section className={cardClass}>
        <h2 className="text-xl font-semibold text-ink">Add consult time</h2>
        <p className="text-sm text-muted">Times are Lagos time (UTC+1).</p>
        {providers.length === 0 ? (
          <p className="text-berry-dark">No pharmacist or provider accounts yet. Create one first.</p>
        ) : (
          <ActionForm action={createSlot} submitLabel="Add time" pendingLabel="Adding…">
            <label className={labelClass}>
              With
              <select name="providerId" required className={inputClass}>
                {providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.role})
                  </option>
                ))}
              </select>
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={labelClass}>
                Type
                <select name="type" required className={inputClass}>
                  {consultTypes.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className={labelClass}>
                Length (minutes)
                <select name="durationMin" defaultValue="15" className={inputClass}>
                  {[15, 30, 45, 60].map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className={labelClass}>
              Starts
              <input name="startsAt" type="datetime-local" required className={inputClass} />
            </label>
          </ActionForm>
        )}
      </section>

      <section className={cardClass}>
        <h2 className="text-xl font-semibold text-ink">Open times, next 14 days</h2>
        {slots.length === 0 ? (
          <p className="text-muted">No open times.</p>
        ) : (
          <ul className="flex max-h-[560px] flex-col divide-y divide-line overflow-y-auto">
            {slots.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-[15px]">
                <span className="font-medium text-text">{formatDayTime(s.startsAt)}</span>
                <span className="text-muted">
                  {consultTypes.find((t) => t.id === s.type)?.name ?? s.type} · {s.durationMin} min · {s.provider.name}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
