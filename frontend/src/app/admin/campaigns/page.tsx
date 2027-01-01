import type { Metadata } from "next";
import { Suspense } from "react";
import { createCampaign, sendCampaign } from "@/actions/marketing";
import { ActionForm } from "@/components/admin/ActionForm";
import { AdminLoading } from "@/components/admin/AdminLoading";
import { cardClass, inputClass, labelClass } from "@/components/admin/classes";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { requireAdmin } from "@/lib/staff";

export const metadata: Metadata = { title: "Campaigns", robots: { index: false } };

type Campaign = {
  id: string;
  name: string;
  subject: string;
  audience: "opted_in" | "lapsed_90_days";
  bonusPoints: number;
  status: "draft" | "sent";
  audienceCount: number;
  sentCount: number;
  failedCount: number;
  sentAt: string | null;
};

const AUDIENCE_LABEL = {
  opted_in: "Everyone who opted in",
  lapsed_90_days: "Opted in, no order in 90 days",
} as const;

export default function CampaignsPage() {
  return (
    <Suspense fallback={<AdminLoading />}>
      <CampaignsContent />
    </Suspense>
  );
}

async function CampaignsContent() {
  const { token } = await requireAdmin("/admin/campaigns");
  const { campaigns, mailerConnected } = await api<{ campaigns: Campaign[]; mailerConnected: boolean }>("/admin/campaigns", { token });

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1fr_1.2fr]">
      <section className={cardClass}>
        <h2 className="text-xl font-semibold text-ink">New campaign</h2>
        <p className="text-sm text-muted">
          Emails go only to customers who agreed to hear from us. Use {"{firstName}"} to say their name. Bonus points are
          added to each customer&apos;s balance when their email is delivered.
        </p>
        {!mailerConnected && (
          <p className="rounded-2xl bg-petal p-3 text-sm font-medium text-berry-dark">
            Email isn&apos;t connected yet, so campaigns can be drafted but not sent. Add RESEND_API_KEY and MAIL_FROM to the server.
          </p>
        )}
        <ActionForm action={createCampaign} submitLabel="Save as draft" pendingLabel="Saving…">
          <label className={labelClass}>
            Campaign name (for your records)
            <input name="name" required minLength={2} placeholder="New Year 2027" className={inputClass} />
          </label>
          <label className={labelClass}>
            Email subject
            <input name="subject" required minLength={2} placeholder="Happy New Year from Wellspring-Medix" className={inputClass} />
          </label>
          <label className={labelClass}>
            Message
            <textarea
              name="body"
              required
              minLength={10}
              rows={7}
              className={inputClass}
              defaultValue={"Dear {firstName},\n\nWishing you a healthy and happy 2027. Thank you for trusting us with your health.\n\nWarm regards,\nWellspring-Medix Pharmacy"}
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>
              Who gets it
              <select name="audience" required className={inputClass}>
                <option value="opted_in">Everyone who opted in</option>
                <option value="lapsed_90_days">Opted in, no order in 90 days</option>
              </select>
            </label>
            <label className={labelClass}>
              Bonus points (optional)
              <input name="bonusPoints" type="number" min="0" max="5000" step="1" defaultValue={0} className={inputClass} />
            </label>
          </div>
        </ActionForm>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold text-ink">Campaigns</h2>
        {campaigns.length === 0 && <p className={cardClass}>No campaigns yet.</p>}
        {campaigns.map((c) => (
          <article key={c.id} className={`${cardClass} gap-3`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex flex-col">
                <h3 className="font-semibold text-text">{c.name}</h3>
                <span className="text-sm text-muted">{c.subject}</span>
                <span className="text-sm text-muted">
                  {AUDIENCE_LABEL[c.audience]}
                  {c.bonusPoints > 0 ? ` · ${c.bonusPoints} bonus points` : ""}
                </span>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-sm font-semibold ${
                  c.status === "sent" ? "bg-sky text-[#0b4f7c]" : "bg-petal text-berry-dark"
                }`}
              >
                {c.status === "sent" ? `Sent ${c.sentAt ? formatDate(c.sentAt) : ""}` : "Draft"}
              </span>
            </div>
            {c.status === "sent" ? (
              <p className="text-sm text-muted">
                Delivered to {c.sentCount}
                {c.failedCount > 0 ? `, ${c.failedCount} failed` : ""}.
              </p>
            ) : (
              <ActionForm action={sendCampaign} submitLabel={`Send to ${c.audienceCount} customer${c.audienceCount === 1 ? "" : "s"}`} variant="ink">
                <input type="hidden" name="id" value={c.id} />
              </ActionForm>
            )}
          </article>
        ))}
      </section>
    </div>
  );
}
