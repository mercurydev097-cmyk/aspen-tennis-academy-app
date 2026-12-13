import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  writeBatch,
  type Unsubscribe,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, fns } from "../lib/firebase";
import type { Session } from "./mockData";
import type { Booking, Customer, DataSnapshot, Promo, Settings, WaitlistEntry } from "./types";

/**
 * Firestore layout
 *   classes/{id}      one class or program (Session)
 *   bookings/{id}     one player in one class (Booking)
 *   customers/{id}    one family account (Customer). App users use their auth uid as the id.
 *   promos/{code}     promo codes
 *   waitlist/{id}     waitlist entries
 *   settings/main     academy settings (Settings)
 *   admins/{uid}      staff who may use the admin dashboard
 */
type ListKey = "classes" | "bookings" | "customers" | "promos" | "waitlist";
const LISTS: ListKey[] = ["classes", "bookings", "customers", "promos", "waitlist"];
const idOf = (key: ListKey, item: { id?: string; code?: string }) => (key === "promos" ? (item as Promo).code : (item as { id: string }).id);

/** Listen to every collection the admin dashboard needs. Returns a function that stops listening. */
export function subscribeAll(
  onList: (key: ListKey, items: unknown[]) => void,
  onSettings: (s: Settings | null) => void,
  onError: (e: Error) => void,
): Unsubscribe {
  const subs = LISTS.map((key) =>
    onSnapshot(
      collection(db(), key),
      (snap) => onList(key, snap.docs.map((d) => (key === "promos" ? { ...d.data(), code: d.id } : { ...d.data(), id: d.id }))),
      onError,
    ),
  );
  subs.push(onSnapshot(doc(db(), "settings", "main"), (d) => onSettings(d.exists() ? (d.data() as Settings) : null), onError));
  return () => subs.forEach((u) => u());
}

/** Write only what changed between two snapshots: new or edited documents, and deletions. */
export async function pushDiff(prev: DataSnapshot, next: DataSnapshot) {
  const ops: { kind: "set" | "del"; path: [string, string]; data?: object }[] = [];
  for (const key of LISTS) {
    const a = (prev[key] ?? []) as { id?: string; code?: string }[];
    const b = (next[key] ?? []) as { id?: string; code?: string }[];
    if (a === b) continue;
    const before = new Map(a.map((x) => [idOf(key, x), JSON.stringify(x)]));
    const after = new Set<string>();
    for (const item of b) {
      const id = idOf(key, item);
      after.add(id);
      if (before.get(id) !== JSON.stringify(item)) ops.push({ kind: "set", path: [key, id], data: item });
    }
    for (const id of before.keys()) if (!after.has(id)) ops.push({ kind: "del", path: [key, id] });
  }
  if (prev.settings !== next.settings && JSON.stringify(prev.settings) !== JSON.stringify(next.settings)) {
    ops.push({ kind: "set", path: ["settings", "main"], data: next.settings });
  }
  // Firestore batches hold up to 500 writes.
  for (let i = 0; i < ops.length; i += 400) {
    const batch = writeBatch(db());
    for (const op of ops.slice(i, i + 400)) {
      const ref = doc(db(), op.path[0], op.path[1]);
      if (op.kind === "set") batch.set(ref, op.data!);
      else batch.delete(ref);
    }
    await batch.commit();
  }
}

/** The first time the admin signs in, create the settings document. */
export async function ensureSettings(defaults: Settings) {
  const ref = doc(db(), "settings", "main");
  const snap = await getDoc(ref);
  if (!snap.exists()) await setDoc(ref, defaults);
}

export async function isAdmin(uid: string) {
  const snap = await getDoc(doc(db(), "admins", uid));
  return snap.exists();
}

/** Refund bookings through Cloud Functions. Card and ACH payments go back through Stripe; other payments are just marked refunded. */
export async function refundBookings(bookingIds: string[], approveRequest = false) {
  if (!bookingIds.length) return;
  const call = httpsCallable<{ bookingIds: string[]; approveRequest: boolean }, { refunded: number }>(fns(), "refundBookings");
  await call({ bookingIds, approveRequest });
}

export async function removeDoc(key: ListKey, id: string) {
  await deleteDoc(doc(db(), key, id));
}

export type { Booking, Customer, Promo, Session, WaitlistEntry };
