import type { PrescriptionStatus } from "../models/prescription.model.js";

export interface PrescriptionDto {
  id: string;
  reference: string;
  status: PrescriptionStatus;
  /** 0 Requested · 1 Reviewing · 2 Ready · 3 Delivered; null when rejected/cancelled. */
  trackerStep: number | null;
  fulfilment: "delivery" | "pickup";
  patientName: string;
  contactPhone: string;
  notes: string | null;
  file: { mime: string; size: number };
  reviewNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
