/**
 * Response shapes from the API. Mirrors backend/src/interfaces — keep in step
 * when an endpoint changes.
 */
export type Tone = "sky" | "rose" | "lilac";

export type Category = { slug: string; name: string; blurb: string; tone: Tone };

export type Product = {
  id: string;
  sku: string;
  name: string;
  category: string;
  /** Integer kobo (₦1 = 100 kobo). */
  priceKobo: number;
  currency: "NGN";
  detail: string;
  pharmacistCheck: boolean;
  inStock: boolean;
  /** Photo ids, in display order. Served by /media/[id]. */
  imageIds: string[];
};

export type User = {
  id: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  role: "patient" | "pharmacist" | "provider" | "driver" | "admin";
  referralCode: string;
  marketingOptIn?: boolean;
};

export type PrescriptionStatus =
  | "requested"
  | "reviewing"
  | "approved"
  | "rejected"
  | "dispensed"
  | "delivered"
  | "cancelled";

export type Prescription = {
  id: string;
  reference: string;
  status: PrescriptionStatus;
  /** 0 Requested · 1 Reviewing · 2 Ready · 3 Delivered; null when rejected or cancelled. */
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
};

export type ConsultType = "pharmacist" | "doctor" | "chronic";

export type ConsultSlot = {
  id: string;
  type: ConsultType;
  startsAt: string;
  durationMin: number;
  provider: { id: string; name: string };
};

export type Summary = {
  user: User;
  points: number;
  activePrescription: Prescription | null;
  nextConsult: {
    bookingId: string;
    type: ConsultType;
    startsAt: string;
    durationMin: number;
    with: string;
  } | null;
};

export type RewardsSummary = {
  balance: number;
  referralCode: string;
  tiers: { points: number; reward: string; unlocked: boolean }[];
  entries: { id: string; points: number; reason: string; createdAt: string }[];
};

/** What a Server Action hands back to the form that called it. */
export type ActionResult<T = undefined> =
  | ({ ok: true } & (T extends undefined ? object : { data: T }))
  | { ok: false; error: string; signIn?: boolean };

export type OrderStatus = "placed" | "preparing" | "ready" | "completed" | "cancelled";

export type Order = {
  id: string;
  reference: string;
  status: OrderStatus;
  fulfilment: "delivery" | "pickup";
  paymentMethod: "on_fulfilment" | "paystack";
  paymentStatus: "unpaid" | "paid";
  contactName: string;
  contactPhone: string;
  deliveryAddress: string | null;
  notes: string | null;
  subtotalKobo: number;
  totalKobo: number;
  createdAt: string;
  updatedAt: string;
  items: { sku: string; name: string; priceKobo: number; quantity: number }[];
};
