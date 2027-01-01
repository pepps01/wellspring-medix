import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { signOut } from "@/actions/auth";
import { cancelConsult } from "@/actions/consult";
import { cancelPrescription } from "@/actions/prescription";
import { ActionButton } from "@/components/account/ActionButton";
import { ClockIcon, FileTextIcon, VideoIcon } from "@/components/icons";
import { buttonClass } from "@/components/ui/button";
import { api } from "@/lib/api";
import { consultTypes, prescriptionHeadline, prescriptionLabel, prescriptionSteps } from "@/lib/content";
import { formatDate, formatDayTime } from "@/lib/format";
import { requireSession } from "@/lib/session";
import type { Prescription, PrescriptionStatus, Summary } from "@/lib/types";

export const metadata: Metadata = {
  title: "My account",
  robots: { index: false },
};

export default function AccountPage() {
  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-6 pt-12 pb-12">
      <Suspense fallback={<AccountSkeleton />}>
        <Dashboard />
      </Suspense>
    </div>
  );
}

async function Dashboard() {
  const { token } = await requireSession("/account");
  const [summary, { prescriptions }] = await Promise.all([
    api<Summary>("/me/summary", { token }),
    api<{ prescriptions: Prescription[] }>("/prescriptions", { token }),
  ]);
  const { user, points, activePrescription: rx, nextConsult } = summary;
  const history = prescriptions.filter((p) => p.id !== rx?.id).slice(0, 6);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-[40px] leading-tight font-semibold tracking-tight text-ink">
          Welcome back{user.firstName ? `, ${user.firstName}` : ""}
        </h1>
        <Link href="/orders" className={buttonClass("outline")}>
          My orders
        </Link>
        <Link href="/account/preferences" className={buttonClass("outline")}>
          Preferences
        </Link>
        <form action={signOut}>
          <button type="submit" className={buttonClass("outline")}>
            Sign out
          </button>
        </form>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[1.3fr_1fr]">
        <div className="flex flex-col gap-5">
          {rx ? <ActivePrescription rx={rx} /> : <NoPrescription />}

          {history.length > 0 && (
            <section aria-labelledby="history-title" className="flex flex-col gap-4 rounded-[26px] bg-white p-6">
              <h2 id="history-title" className="text-xl font-semibold text-ink">
                Past prescriptions
              </h2>
              <ul className="flex flex-col divide-y divide-line">
                {history.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                    <span className="flex min-w-40 flex-1 flex-col">
                      <span className="font-semibold text-text">#{p.reference}</span>
                      <span className="text-sm text-subtle">Sent {formatDate(p.createdAt)}</span>
                      {p.status === "rejected" && p.reviewNote && (
                        <span className="text-sm text-muted">Pharmacist: {p.reviewNote}</span>
                      )}
                    </span>
                    <StatusChip status={p.status} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="flex flex-col gap-5">
          <section aria-labelledby="consult-title" className="flex items-center gap-4 rounded-[26px] bg-white p-5">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-petal text-berry-dark">
              <VideoIcon />
            </span>
            {nextConsult ? (
              <>
                <span className="flex flex-1 flex-col">
                  <h2 id="consult-title" className="font-semibold text-ink">
                    {consultTypes.find((t) => t.id === nextConsult.type)?.name ?? "Consult"} · {nextConsult.with}
                  </h2>
                  <span className="text-sm text-subtle">{formatDayTime(nextConsult.startsAt)}</span>
                </span>
                <ActionButton
                  action={cancelConsult.bind(null, nextConsult.bookingId)}
                  label="Cancel"
                  pendingLabel="Cancelling…"
                  confirm="Cancel this appointment? The time will be offered to someone else."
                />
              </>
            ) : (
              <>
                <span className="flex flex-1 flex-col">
                  <h2 id="consult-title" className="font-semibold text-ink">
                    No upcoming consults
                  </h2>
                  <span className="text-sm text-subtle">Talk to a pharmacist about anything.</span>
                </span>
                <Link href="/consult" className="text-sm font-semibold text-berry-dark hover:text-ink">
                  Book
                </Link>
              </>
            )}
          </section>

          <section
            aria-labelledby="points-title"
            className="flex items-center justify-between gap-4 rounded-[26px] bg-ink px-6 py-5 text-white"
          >
            <div className="flex flex-col">
              <h2 id="points-title" className="text-sm text-ink-soft">
                Wellspring Rewards
              </h2>
              <span className="text-2xl font-semibold">{points.toLocaleString("en-NG")} pts</span>
            </div>
            <Link
              href="/rewards"
              className="inline-flex min-h-11 items-center rounded-full bg-magenta px-5 font-semibold text-white hover:bg-berry"
            >
              Redeem
            </Link>
          </section>

          {/* TODO(api): refills and today's doses once the adherence API exists (module C7). */}
          <section aria-labelledby="doses-title" className="flex gap-4 rounded-[26px] bg-white p-5">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-sky text-blue">
              <ClockIcon />
            </span>
            <span className="flex flex-col gap-0.5">
              <h2 id="doses-title" className="font-semibold text-ink">
                Medication reminders — coming soon
              </h2>
              <span className="text-sm leading-relaxed text-subtle">
                Refill dates and daily dose check-ins will appear here.
              </span>
            </span>
          </section>
        </div>
      </div>
    </>
  );
}

function ActivePrescription({ rx }: { rx: Prescription }) {
  const step = rx.trackerStep ?? 0;
  const progress = ((step + 0.5) / prescriptionSteps.length) * 100;
  return (
    <section aria-labelledby="rx-title" className="flex flex-col gap-4 rounded-[26px] bg-white p-6">
      <div className="flex items-center gap-4">
        <div className="flex flex-1 flex-col gap-1">
          <span className="text-sm text-subtle">Prescription #{rx.reference}</span>
          <h2 id="rx-title" className="text-xl leading-snug font-semibold text-ink">
            {prescriptionHeadline[rx.status]}
          </h2>
          <span className="text-sm text-subtle">
            Sent {formatDate(rx.createdAt)} · {rx.fulfilment === "delivery" ? "Delivery" : "Collect in store"}
          </span>
        </div>
        <span className="flex size-15 shrink-0 items-center justify-center rounded-[18px] bg-rose text-berry-dark">
          <FileTextIcon size={28} />
        </span>
      </div>
      <div
        className="h-1.5 rounded-full bg-[#f3e3ec]"
        role="progressbar"
        aria-label="Prescription progress"
        aria-valuemin={1}
        aria-valuemax={prescriptionSteps.length}
        aria-valuenow={step + 1}
        aria-valuetext={prescriptionSteps[step]}
      >
        <div className="h-full rounded-full bg-berry" style={{ width: `${progress}%` }} />
      </div>
      <ol className="flex justify-between text-xs sm:text-sm">
        {prescriptionSteps.map((s, i) => (
          <li key={s} className={i <= step ? "font-semibold text-text" : "text-subtle"}>
            {s}
          </li>
        ))}
      </ol>
      {rx.reviewNote && <p className="rounded-2xl bg-blush p-3 text-[15px] text-muted">Pharmacist: {rx.reviewNote}</p>}
      {rx.status === "requested" && (
        <div className="flex justify-end">
          <ActionButton
            action={cancelPrescription.bind(null, rx.id)}
            label="Withdraw this prescription"
            pendingLabel="Withdrawing…"
            confirm="Withdraw this prescription? You can upload it again later."
          />
        </div>
      )}
    </section>
  );
}

function NoPrescription() {
  return (
    <section aria-labelledby="rx-title" className="flex flex-col items-start gap-3 rounded-[26px] bg-white p-6">
      <h2 id="rx-title" className="text-xl font-semibold text-ink">
        No prescriptions in progress
      </h2>
      <p className="text-[15px] leading-relaxed text-muted">
        Upload a photo or PDF from your doctor and a pharmacist will take it from there.
      </p>
      <Link href="/prescriptions" className={buttonClass("ink", "lg")}>
        + Add prescription
      </Link>
    </section>
  );
}

const chipTone: Record<PrescriptionStatus, string> = {
  requested: "bg-sky text-[#0b4f7c]",
  reviewing: "bg-sky text-[#0b4f7c]",
  approved: "bg-petal text-berry-dark",
  dispensed: "bg-petal text-berry-dark",
  delivered: "bg-mist text-text",
  rejected: "bg-rose text-berry-dark",
  cancelled: "bg-mist text-subtle",
};

function StatusChip({ status }: { status: PrescriptionStatus }) {
  return (
    <span className={`rounded-full px-3 py-1 text-sm font-medium ${chipTone[status]}`}>{prescriptionLabel[status]}</span>
  );
}

function AccountSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-8" aria-busy="true" aria-label="Loading your account">
      <div className="h-12 w-80 max-w-full rounded-2xl bg-white" />
      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <div className="h-56 rounded-[26px] bg-white" />
        <div className="flex flex-col gap-5">
          <div className="h-24 rounded-[26px] bg-white" />
          <div className="h-24 rounded-[26px] bg-ink/80" />
        </div>
      </div>
    </div>
  );
}
