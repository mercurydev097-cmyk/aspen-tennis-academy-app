import type { ProgramType } from "./mockData";

export type PayMethod = "card" | "ach" | "cash" | "comp";
export type BookingStatus = "confirmed" | "refunded" | "credited" | "cancelled";

export interface Booking {
  id: string;
  sessionId: string;
  customerId: string;
  playerName: string;
  amount: number; // what the player actually paid (after discount)
  discount: number;
  promoCode?: string;
  method: PayMethod;
  status: BookingStatus;
  checkedIn: boolean;
  createdAt: string; // ISO date yyyy-mm-dd
  note?: string;
  /** Stripe payment behind this booking (set by Cloud Functions). */
  paymentIntentId?: string;
  /** ACH payments take a few days: "processing" until Stripe confirms. */
  paymentState?: "processing" | "paid" | "failed";
  /** A player asked to cancel this booking from the app. The admin approves or declines it. */
  cancelRequest?: CancelRequest;
}

export interface CancelRequest {
  reason: string;
  note?: string;
  wants: "refund" | "credit";
  at: string; // ISO date
  state: "pending" | "approved" | "declined";
  lateRequest?: boolean; // sent inside the cancellation cutoff window
}

export interface CustomerPlayer {
  id: string;
  name: string;
  level: string; // NTRP, e.g. "3.0"
  type: ProgramType;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  players: CustomerPlayer[];
  notes: string;
  credit: number;
  oneClick: boolean;
  createdAt: string;
}

export interface Promo {
  code: string;
  type: "percent" | "amount";
  value: number;
  active: boolean;
  limit?: number;
  expires?: string; // ISO date
}

export interface WaitlistEntry {
  id: string;
  sessionId: string;
  customerId: string;
  playerName: string;
  createdAt: string; // ISO date
}

export interface OfferBanner {
  enabled: boolean;
  title: string;
  text: string;
  code: string;
}

export const DEFAULT_BANNER: OfferBanner = {
  enabled: true,
  title: "Holiday court special",
  text: "10% off any adult drill this week.",
  code: "DEMO10",
};

export interface AboutContent {
  paragraphs: string[];
  established: number;
  yearsCoaching: number;
  award: string;
  courts: string[];
  leagues: string[];
  coachName: string;
  coachTitle: string;
}

export interface Settings {
  locations: string[];
  instructors: string[];
  levels: string[];
  /** Player skill levels the admin can edit (NTRP style). Optional for older saved data. */
  playerLevels?: string[];
  tags: string[];
  defaultCapacity: number;
  cancelCutoffHours: number;
  cancelPolicy: string;
  notifications: { confirmation: string; cancellation: string; reminder: string };
  payments: {
    card: boolean;
    ach: boolean;
    achFee: number;
    cardPct: number;
    cardFixed: number;
    oneClickDefault: boolean;
  };
  about: AboutContent;
  banner?: OfferBanner;
  /** Privacy policy and terms shown in the app. Optional for older saved data. */
  legal?: { privacy: string; terms: string };
}

export interface DataSnapshot {
  classes: import("./mockData").Session[];
  bookings: Booking[];
  customers: Customer[];
  promos: Promo[];
  settings: Settings;
  waitlist?: WaitlistEntry[];
}
