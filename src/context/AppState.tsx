import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import {
  describeWhen,
  initialFamily,
  initialUpcoming,
  type FamilyMember,
  type Session,
  type UpcomingBooking,
} from "../data/mockData";
import { uid, useData } from "../data/store";
import type { Booking, PayMethod } from "../data/types";

export interface SavedCard {
  id: string;
  brand: string;
  last4: string;
  exp: string;
}

export interface CartItem {
  sessionId: string;
  memberId: string;
}

interface AppStateShape {
  family: FamilyMember[];
  upcoming: UpcomingBooking[];
  cart: CartItem[];
  addFamilyMember: (m: Omit<FamilyMember, "id" | "initials" | "enrolledSessionIds">) => void;
  updateFamilyMember: (id: string, patch: Partial<FamilyMember>) => void;
  removeFamilyMember: (id: string) => void;
  addToCart: (sessionId: string, memberId: string) => void;
  clearCart: () => void;
  confirmBooking: (opts?: { method?: PayMethod; promoCode?: string; discountRate?: number }) => void;
  getSession: (id: string) => Session | undefined;
  getMember: (id: string) => FamilyMember | undefined;
  /** The admin-side booking record behind a family booking (status, refunds, cancel requests). */
  recordFor: (sessionId: string, memberId: string) => Booking | undefined;
  cards: SavedCard[];
  defaultCard: SavedCard | undefined;
  addCard: (c: Omit<SavedCard, "id">) => void;
  removeCard: (id: string) => void;
  setDefaultCard: (id: string) => void;
}

const AppStateContext = createContext<AppStateShape | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const { classes: sessions, addBookings, today, bookings } = useData();
  const [cards, setCards] = useState<SavedCard[]>([{ id: "card-1", brand: "Visa", last4: "4242", exp: "08/28" }]);
  const [defaultCardId, setDefaultCardId] = useState<string | null>("card-1");
  const addCard = (c: Omit<SavedCard, "id">) => {
    const id = `card-${Date.now()}`;
    setCards((list) => [...list, { ...c, id }]);
    setDefaultCardId((d) => d ?? id);
  };
  const removeCard = (id: string) => {
    setCards((list) => {
      const next = list.filter((c) => c.id !== id);
      setDefaultCardId((d) => (d === id ? next[0]?.id ?? null : d));
      return next;
    });
  };
  const [family, setFamily] = useState<FamilyMember[]>(initialFamily);
  const [upcoming, setUpcoming] = useState<UpcomingBooking[]>(initialUpcoming);
  const [cart, setCart] = useState<CartItem[]>([]);

  const addFamilyMember: AppStateShape["addFamilyMember"] = (m) => {
    const id = `${m.name.toLowerCase().replace(/\s+/g, "-")}-${Date.now()}`;
    const initials = m.name
      .split(" ")
      .map((p) => p[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();
    setFamily((f) => [...f, { ...m, id, initials, enrolledSessionIds: [] }]);
  };

  const updateFamilyMember: AppStateShape["updateFamilyMember"] = (id, patch) => {
    setFamily((f) => f.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  };

  const removeFamilyMember: AppStateShape["removeFamilyMember"] = (id) => {
    setFamily((f) => f.filter((m) => m.id !== id));
    setUpcoming((u) => u.filter((b) => b.memberId !== id));
  };

  const addToCart: AppStateShape["addToCart"] = (sessionId, memberId) => {
    setCart((c) =>
      c.some((i) => i.sessionId === sessionId && i.memberId === memberId)
        ? c
        : [...c, { sessionId, memberId }]
    );
  };

  const clearCart = () => setCart([]);

  const confirmBooking: AppStateShape["confirmBooking"] = (opts = {}) => {
    const rate = opts.discountRate ?? 0;
    addBookings(
      cart.flatMap((item, i) => {
        const s = sessions.find((x) => x.id === item.sessionId);
        const m = family.find((f) => f.id === item.memberId);
        if (!s || !m) return [];
        const discount = Math.round(s.price * rate * 100) / 100;
        return [
          {
            id: uid(`b${i}`),
            sessionId: s.id,
            customerId: "c-sarah",
            playerName: m.name,
            amount: s.price - discount,
            discount,
            promoCode: rate > 0 ? opts.promoCode : undefined,
            method: opts.method ?? "card",
            status: "confirmed" as const,
            checkedIn: false,
            createdAt: today,
          },
        ];
      })
    );
    setUpcoming((u) => [
      ...u,
      ...cart.map((item, i) => ({
        id: `b-${Date.now()}-${i}`,
        sessionId: item.sessionId,
        memberId: item.memberId,
        when: describeWhen(sessions.find((x) => x.id === item.sessionId)!),
      })),
    ]);
    setFamily((f) =>
      f.map((m) => {
        const added = cart.filter((c) => c.memberId === m.id).map((c) => c.sessionId);
        if (!added.length) return m;
        return {
          ...m,
          enrolledSessionIds: Array.from(new Set([...m.enrolledSessionIds, ...added])),
        };
      })
    );
    setCart([]);
  };

  const getSession = (id: string) => sessions.find((s) => s.id === id);
  const getMember = (id: string) => family.find((m) => m.id === id);
  const recordFor = (sessionId: string, memberId: string) => {
    const m = family.find((f) => f.id === memberId);
    if (!m) return undefined;
    const list = bookings.filter((b) => b.sessionId === sessionId && b.customerId === "c-sarah" && b.playerName === m.name);
    return list.find((b) => b.status === "confirmed") ?? list[list.length - 1];
  };
  const defaultCard = cards.find((c) => c.id === defaultCardId);

  const value = useMemo(
    () => ({
      family,
      upcoming,
      cart,
      addFamilyMember,
      updateFamilyMember,
      removeFamilyMember,
      addToCart,
      clearCart,
      confirmBooking,
      getSession,
      getMember,
      recordFor,
      cards,
      defaultCard,
      addCard,
      removeCard,
      setDefaultCard: (id: string) => setDefaultCardId(id),
    }),
    [family, upcoming, cart, sessions, bookings, cards, defaultCardId]
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState() {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error("useAppState must be used within AppStateProvider");
  return ctx;
}
