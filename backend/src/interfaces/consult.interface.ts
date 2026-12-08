import type { ConsultType } from "../models/consult.model.js";

export interface ConsultSlotDto {
  id: string;
  type: ConsultType;
  startsAt: string;
  durationMin: number;
  provider: { id: string; name: string };
}

export interface ConsultBookingDto {
  id: string;
  status: "booked" | "cancelled" | "completed";
  reason: string | null;
  slot: ConsultSlotDto;
  createdAt: string;
}
