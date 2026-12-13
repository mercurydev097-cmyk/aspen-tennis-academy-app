import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ensureSettings, pushDiff, refundBookings, subscribeAll } from "./remote";
import type { Session } from "./mockData";
import { buildSeed, defaultSettings, DEMO_TODAY, pastClasses, seedBookings } from "./seed";
import type { Booking, BookingStatus, CancelRequest, Customer, DataSnapshot, Promo, Settings, WaitlistEntry } from "./types";

const KEY = "aspen-data-v1";

function load(): DataSnapshot {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw);
      if (d && Array.isArray(d.classes) && Array.isArray(d.bookings) && d.settings) return withHistory(d as DataSnapshot);
    }
  } catch {
    /* storage unavailable: fall back to seed */
  }
  return buildSeed();
}

/** Older saved data has no past classes. Add the month of history once so the Book page can show it. */
function withHistory(d: DataSnapshot): DataSnapshot {
  if (d.classes.some((c) => c.date && c.date < DEMO_TODAY)) return d;
  const past = pastClasses().map((c) => ({ ...c }));
  const pastBookings = seedBookings(past, d.customers).filter((b) => past.some((c) => c.id === b.sessionId)).map((b) => ({ ...b, id: `h-${b.id}` }));
  return { ...d, classes: [...past, ...d.classes], bookings: [...pastBookings, ...d.bookings] };
}

/** Real local date as yyyy-mm-dd (used when connected to Firebase). */
export function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function emptySnapshot(): DataSnapshot {
  return { classes: [], bookings: [], customers: [], promos: [], waitlist: [], settings: defaultSettings() };
}

export type DataSource = "demo" | "firebase";

export const uid = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function shortDate(iso: string) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

/** "08:30" -> "8:30 AM" */
export function to12h(t: string) {
  const [h, m] = t.split(":").map(Number);
  const ap = h >= 12 ? "PM" : "AM";
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${ap}`;
}

/** "8:30 AM" -> "08:30" */
export function to24h(t?: string) {
  if (!t) return "";
  const m = t.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return "";
  let h = Number(m[1]) % 12;
  if (m[3].toUpperCase() === "PM") h += 12;
  return `${String(h).padStart(2, "0")}:${m[2]}`;
}

/** Sortable key: date then 24h start time (plain "10:00 AM" strings sort wrong). */
export function classKey(c: { date?: string; startTime?: string }) {
  return `${c.date ?? "9999-99-99"} ${to24h(c.startTime) || "00:00"}`;
}

export function minutesBetween(a: string, b: string) {
  const [ah, am] = a.split(":").map(Number);
  const [bh, bm] = b.split(":").map(Number);
  return bh * 60 + bm - (ah * 60 + am);
}

export function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export type PromoCheck = { ok: true; promo: Promo } | { ok: false; reason: string };

interface DataShape extends DataSnapshot {
  today: string;
  source: DataSource;
  /** Firebase mode: true once the first data has arrived. Always true in demo mode. */
  loaded: boolean;
  /** Firebase mode: last save or load problem, shown in the admin. */
  syncError: string | null;
  waitlist: WaitlistEntry[];
  joinWaitlist: (e: Omit<WaitlistEntry, "id" | "createdAt">) => void;
  leaveWaitlist: (id: string) => void;
  // classes
  addClasses: (list: Session[]) => void;
  updateClass: (id: string, patch: Partial<Session>) => void;
  updateSeries: (seriesId: string, fromDate: string, patch: Partial<Session>) => void;
  deleteClass: (id: string) => void;
  cancelClass: (id: string, resolution: "refund" | "credit" | "none") => void;
  reopenClass: (id: string) => void;
  // bookings
  bookedCount: (sessionId: string) => number;
  isFull: (sessionId: string) => boolean;
  addBookings: (list: Booking[]) => void;
  updateBooking: (id: string, patch: Partial<Booking>) => void;
  resolveBooking: (id: string, to: "refund" | "credit") => void;
  /** Player asks to cancel. Creates the booking record first if the admin side has none yet. */
  requestCancel: (b: Omit<Booking, "id" | "createdAt" | "status" | "checkedIn" | "discount" | "method"> & { method?: Booking["method"] }, req: Omit<CancelRequest, "at" | "state">) => void;
  /** Admin approves (refund or credit, as the player asked) or declines a cancel request. */
  reviewCancel: (bookingId: string, approve: boolean) => void;
  // customers
  upsertCustomer: (c: Customer) => void;
  // promos
  upsertPromo: (p: Promo, oldCode?: string) => void;
  deletePromo: (code: string) => void;
  promoUses: (code: string) => number;
  checkPromo: (code: string) => PromoCheck;
  // settings
  updateSettings: (patch: Partial<Settings>) => void;
  resetData: () => void;
}

const Ctx = createContext<DataShape | null>(null);

const counts = (b: Booking) => b.status === "confirmed";

export function DataProvider({ children, source = "demo" }: { children: ReactNode; source?: DataSource }) {
  const live = source === "firebase";
  const [data, setData] = useState<DataSnapshot>(() => (live ? emptySnapshot() : load()));
  const dataRef = useRef(data);
  dataRef.current = data;
  const [loaded, setLoaded] = useState(!live);
  const [syncError, setSyncError] = useState<string | null>(null);
  const TODAY = live ? todayIso() : DEMO_TODAY;

  // Demo mode: another tab on this site changed the data, pick it up.
  useEffect(() => {
    if (live) return;
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) setData(load());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [live]);

  useEffect(() => {
    if (live) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
      /* ignore */
    }
  }, [data, live]);

  // Firebase mode: live updates from Firestore.
  useEffect(() => {
    if (!live) return;
    let first = true;
    ensureSettings(defaultSettings()).catch((e) => setSyncError(String(e.message ?? e)));
    const stop = subscribeAll(
      (key, items) => {
        setData((d) => ({ ...d, [key]: items }));
        if (first) { first = false; setLoaded(true); }
      },
      (s) => s && setData((d) => ({ ...d, settings: { ...defaultSettings(), ...s } })),
      (e) => setSyncError(e.message),
    );
    return stop;
  }, [live]);

  const value = useMemo<DataShape>(() => {
    const set = (fn: (d: DataSnapshot) => DataSnapshot) => {
      const prev = dataRef.current;
      const next = fn(prev);
      if (next === prev) return;
      dataRef.current = next;
      setData(next);
      if (live) pushDiff(prev, next).catch((e) => setSyncError(`Could not save: ${e.message ?? e}`));
    };
    /** Firebase mode: refunds go through Cloud Functions so card and ACH money really goes back. */
    const refundRemote = (ids: string[], approveRequest = false) =>
      refundBookings(ids, approveRequest).catch((e) => setSyncError(`Refund failed: ${e.message ?? e}`));
    const bookedCount = (sid: string) => data.bookings.filter((b) => b.sessionId === sid && counts(b)).length;
    const promoUses = (code: string) =>
      data.bookings.filter((b) => b.promoCode === code && b.status !== "refunded" && b.status !== "cancelled").length;
    return {
      ...data,
      today: TODAY,
      source,
      loaded,
      syncError,
      waitlist: data.waitlist ?? [],
      joinWaitlist: (e) =>
        set((d) => {
          const list = d.waitlist ?? [];
          if (list.some((x) => x.sessionId === e.sessionId && x.playerName === e.playerName)) return d;
          return { ...d, waitlist: [...list, { ...e, id: uid("w"), createdAt: TODAY }] };
        }),
      leaveWaitlist: (id) => set((d) => ({ ...d, waitlist: (d.waitlist ?? []).filter((x) => x.id !== id) })),
      addClasses: (list) => set((d) => ({ ...d, classes: [...d.classes, ...list] })),
      updateClass: (id, patch) =>
        set((d) => ({ ...d, classes: d.classes.map((c) => (c.id === id ? { ...c, ...patch } : c)) })),
      updateSeries: (seriesId, fromDate, patch) =>
        set((d) => ({
          ...d,
          classes: d.classes.map((c) =>
            c.seriesId === seriesId && (c.date ?? "") >= fromDate ? { ...c, ...patch } : c
          ),
        })),
      deleteClass: (id) =>
        set((d) => ({ ...d, classes: d.classes.filter((c) => c.id !== id) })),
      cancelClass: (id, resolution) => {
        if (live && resolution === "refund") {
          const ids = dataRef.current.bookings.filter((b) => b.sessionId === id && b.status === "confirmed").map((b) => b.id);
          set((d) => ({ ...d, classes: d.classes.map((c) => (c.id === id ? { ...c, status: "cancelled" } : c)) }));
          refundRemote(ids);
          return;
        }
        set((d) => {
          const status: BookingStatus =
            resolution === "refund" ? "refunded" : resolution === "credit" ? "credited" : "cancelled";
          const affected = d.bookings.filter((b) => b.sessionId === id && b.status === "confirmed");
          const credits = new Map<string, number>();
          if (resolution === "credit") affected.forEach((b) => credits.set(b.customerId, (credits.get(b.customerId) ?? 0) + b.amount));
          return {
            ...d,
            classes: d.classes.map((c) => (c.id === id ? { ...c, status: "cancelled" } : c)),
            bookings: d.bookings.map((b) => (b.sessionId === id && b.status === "confirmed" ? { ...b, status } : b)),
            customers: d.customers.map((c) => (credits.has(c.id) ? { ...c, credit: c.credit + credits.get(c.id)! } : c)),
          };
        });
      },
      reopenClass: (id) =>
        set((d) => ({ ...d, classes: d.classes.map((c) => (c.id === id ? { ...c, status: "open" } : c)) })),
      bookedCount,
      isFull: (sid) => {
        const cls = data.classes.find((c) => c.id === sid);
        return !!cls?.capacity && bookedCount(sid) >= cls.capacity;
      },
      addBookings: (list) => set((d) => ({ ...d, bookings: [...d.bookings, ...list] })),
      updateBooking: (id, patch) =>
        set((d) => ({ ...d, bookings: d.bookings.map((b) => (b.id === id ? { ...b, ...patch } : b)) })),
      resolveBooking: (id, to) => {
        if (live && to === "refund") return void refundRemote([id]);
        set((d) => {
          const b = d.bookings.find((x) => x.id === id);
          if (!b || b.status !== "confirmed") return d;
          return {
            ...d,
            bookings: d.bookings.map((x) =>
              x.id === id ? { ...x, status: to === "refund" ? "refunded" : "credited", checkedIn: false } : x
            ),
            customers:
              to === "credit"
                ? d.customers.map((c) => (c.id === b.customerId ? { ...c, credit: c.credit + b.amount } : c))
                : d.customers,
          };
        });
      },
      requestCancel: (b, req) =>
        set((d) => {
          const request: CancelRequest = { ...req, at: TODAY, state: "pending" };
          const existing = d.bookings.find(
            (x) => x.sessionId === b.sessionId && x.customerId === b.customerId && x.playerName === b.playerName && x.status === "confirmed",
          );
          if (existing) return { ...d, bookings: d.bookings.map((x) => (x.id === existing.id ? { ...x, cancelRequest: request } : x)) };
          return {
            ...d,
            bookings: [
              ...d.bookings,
              { ...b, id: uid("b"), method: b.method ?? "card", discount: 0, status: "confirmed", checkedIn: false, createdAt: TODAY, cancelRequest: request },
            ],
          };
        }),
      reviewCancel: (bookingId, approve) => {
        const target = dataRef.current.bookings.find((x) => x.id === bookingId);
        if (live && approve && target?.cancelRequest?.wants === "refund") return void refundRemote([bookingId], true);
        set((d) => {
          const b = d.bookings.find((x) => x.id === bookingId);
          if (!b?.cancelRequest) return d;
          const req: CancelRequest = { ...b.cancelRequest, state: approve ? "approved" : "declined" };
          const to = b.cancelRequest.wants;
          return {
            ...d,
            bookings: d.bookings.map((x) =>
              x.id === bookingId
                ? approve
                  ? { ...x, cancelRequest: req, status: to === "refund" ? "refunded" : "credited", checkedIn: false }
                  : { ...x, cancelRequest: req }
                : x,
            ),
            customers:
              approve && to === "credit"
                ? d.customers.map((c) => (c.id === b.customerId ? { ...c, credit: c.credit + b.amount } : c))
                : d.customers,
          };
        });
      },
      upsertCustomer: (c) =>
        set((d) => ({
          ...d,
          customers: d.customers.some((x) => x.id === c.id)
            ? d.customers.map((x) => (x.id === c.id ? c : x))
            : [...d.customers, c],
        })),
      upsertPromo: (p, oldCode) =>
        set((d) => {
          const key = oldCode ?? p.code;
          const exists = d.promos.some((x) => x.code === key);
          return {
            ...d,
            promos: exists ? d.promos.map((x) => (x.code === key ? p : x)) : [...d.promos, p],
            bookings:
              oldCode && oldCode !== p.code
                ? d.bookings.map((b) => (b.promoCode === oldCode ? { ...b, promoCode: p.code } : b))
                : d.bookings,
          };
        }),
      deletePromo: (code) => set((d) => ({ ...d, promos: d.promos.filter((p) => p.code !== code) })),
      promoUses,
      checkPromo: (raw) => {
        const code = raw.trim().toUpperCase();
        if (!code) return { ok: false, reason: "Enter a promo code." };
        const p = data.promos.find((x) => x.code.toUpperCase() === code);
        if (!p || !p.active) return { ok: false, reason: "This promo code is not valid." };
        if (p.expires && p.expires < TODAY) return { ok: false, reason: "This promo code has expired." };
        if (p.limit && promoUses(p.code) >= p.limit) return { ok: false, reason: "This promo code has been fully used." };
        return { ok: true, promo: p };
      },
      updateSettings: (patch) => set((d) => ({ ...d, settings: { ...d.settings, ...patch } })),
      resetData: () => (live ? set(() => ({ ...buildSeed(), settings: dataRef.current.settings })) : setData(buildSeed())),
    };
  }, [data, live, loaded, syncError, source, TODAY]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useData must be used within DataProvider");
  return ctx;
}

