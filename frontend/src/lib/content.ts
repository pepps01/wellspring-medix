/** Fixed copy and labels used across pages. Data comes from the API (see catalog.ts, session.ts). */
import type { ConsultType, PrescriptionStatus } from "@/lib/types";

export const consultTypes: { id: ConsultType; name: string; detail: string }[] = [
  { id: "pharmacist", name: "Pharmacist chat", detail: "15 min · medicines, side effects, what to take" },
  { id: "doctor", name: "Doctor video consult", detail: "20 min · diagnosis and e-prescription" },
  { id: "chronic", name: "Chronic care review", detail: "30 min · diabetes, blood pressure, asthma" },
];

export const prescriptionSteps = ["Requested", "Reviewing", "Ready", "Delivered"] as const;

export const prescriptionHeadline: Record<PrescriptionStatus, string> = {
  requested: "We've received your prescription",
  reviewing: "A pharmacist is reviewing your prescription",
  approved: "Approved — we're preparing your medicines",
  dispensed: "Your medicines are ready",
  delivered: "Delivered",
  rejected: "We couldn't fill this prescription",
  cancelled: "Cancelled",
};

export const prescriptionLabel: Record<PrescriptionStatus, string> = {
  requested: "Received",
  reviewing: "In review",
  approved: "Approved",
  dispensed: "Ready",
  delivered: "Delivered",
  rejected: "Not filled",
  cancelled: "Cancelled",
};

/** Shown to guests; signed-in patients see the live tiers from the API. */
export const rewardTiers = [
  { points: 500, reward: "Free delivery on your next order" },
  { points: 1000, reward: "10% off any wellness product" },
  { points: 2500, reward: "Free blood pressure & glucose check" },
] as const;
