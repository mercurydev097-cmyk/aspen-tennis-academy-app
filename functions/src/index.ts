/**
 * Aspen Tennis Academy Cloud Functions.
 *
 * createCheckout  (app)    Prices a family's cart on the server, holds nothing yet, and starts a Stripe payment.
 * stripeWebhook   (Stripe) Turns a paid (or ACH processing) payment into real bookings.
 * refundBookings  (admin)  Refunds bookings. Card and ACH money goes back through Stripe.
 * deleteMyAccount (app)    Lets a family delete their account (required by the App Store and Google Play).
 *
 * Secrets (set once with the Firebase CLI, never put them in code or chat):
 *   firebase functions:secrets:set STRIPE_SECRET_KEY
 *   firebase functions:secrets:set STRIPE_WEBHOOK_SECRET
 */
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore, type Transaction } from "firebase-admin/firestore";
import { defineSecret } from "firebase-functions/params";
import { HttpsError, onCall, onRequest } from "firebase-functions/v2/https";
import { setGlobalOptions } from "firebase-functions/v2";
import * as logger from "firebase-functions/logger";
import Stripe from "stripe";

initializeApp();
const db = getFirestore();
db.settings({ ignoreUndefinedProperties: true });

setGlobalOptions({ region: "us-central1", maxInstances: 10 });

const STRIPE_SECRET_KEY = defineSecret("STRIPE_SECRET_KEY");
const STRIPE_WEBHOOK_SECRET = defineSecret("STRIPE_WEBHOOK_SECRET");
const stripe = () => new Stripe(STRIPE_SECRET_KEY.value(), { apiVersion: "2025-08-27.basil" });

const TZ = "America/Chicago";
const cents = (dollars: number) => Math.round(dollars * 100);
const dollars = (c: number) => Math.round(c) / 100;

/** Today in the academy's time zone, as yyyy-mm-dd. */
function todayIso() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

async function requireAdmin(uid?: string) {
  if (!uid) throw new HttpsError("unauthenticated", "Please sign in.");
  const snap = await db.doc(`admins/${uid}`).get();
  if (!snap.exists) throw new HttpsError("permission-denied", "Staff only.");
}

type CartItem = { sessionId: string; playerName: string };
type CheckoutItem = CartItem & { title: string; price: number; amount: number; discount: number };
type Checkout = {
  customerId: string;
  items: CheckoutItem[];
  promoCode?: string;
  creditUsed: number;
  method: "card" | "ach";
  achFee: number;
  total: number;
  paymentIntentId?: string;
  status: "awaiting_payment" | "processing" | "fulfilled" | "failed";
  bookingIds?: string[];
  createdAt: FieldValue;
};

const activeStatus = (s: string) => s === "confirmed";

// ---------------------------------------------------------------------------
// createCheckout
// ---------------------------------------------------------------------------
export const createCheckout = onCall({ secrets: [STRIPE_SECRET_KEY] }, async (req) => {
  const uid = req.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Please sign in to book.");
  const { items, promoCode, method = "card", useCredit = true } = (req.data ?? {}) as {
    items?: CartItem[];
    promoCode?: string;
    method?: "card" | "ach";
    useCredit?: boolean;
  };
  if (!Array.isArray(items) || items.length === 0 || items.length > 20) throw new HttpsError("invalid-argument", "Your cart is empty.");

  const [settingsSnap, customerSnap] = await Promise.all([db.doc("settings/main").get(), db.doc(`customers/${uid}`).get()]);
  const settings = settingsSnap.data() ?? {};
  const pay = settings.payments ?? { card: true, ach: true, achFee: 0 };
  if (method === "card" && !pay.card) throw new HttpsError("failed-precondition", "Card payments are turned off.");
  if (method === "ach" && !pay.ach) throw new HttpsError("failed-precondition", "Bank payments are turned off.");
  if (!customerSnap.exists) throw new HttpsError("failed-precondition", "Finish setting up your family profile first.");
  const customer = customerSnap.data()!;

  // Price every item from the server copy of the class, never from the app.
  const today = todayIso();
  const priced: CheckoutItem[] = [];
  for (const it of items) {
    if (!it?.sessionId || !it?.playerName) throw new HttpsError("invalid-argument", "Something in your cart is missing.");
    const cls = (await db.doc(`classes/${it.sessionId}`).get()).data();
    if (!cls || cls.status !== "open") throw new HttpsError("failed-precondition", "One of these classes is no longer available.");
    if (cls.date && cls.date < today) throw new HttpsError("failed-precondition", `${cls.title} has already taken place.`);
    const booked = await db.collection("bookings").where("sessionId", "==", it.sessionId).where("status", "==", "confirmed").get();
    if (cls.capacity && booked.size >= cls.capacity) throw new HttpsError("resource-exhausted", `${cls.title} is full. Join the waitlist instead.`);
    if (booked.docs.some((d) => d.data().playerName === it.playerName)) throw new HttpsError("already-exists", `${it.playerName} is already booked into ${cls.title}.`);
    priced.push({ ...it, title: cls.title, price: cls.price, amount: cls.price, discount: 0 });
  }

  // Promo code.
  const subtotal = priced.reduce((s, i) => s + i.price, 0);
  let code: string | undefined;
  if (promoCode?.trim()) {
    code = promoCode.trim().toUpperCase();
    const p = (await db.doc(`promos/${code}`).get()).data();
    if (!p || !p.active) throw new HttpsError("failed-precondition", "This promo code is not valid.");
    if (p.expires && p.expires < today) throw new HttpsError("failed-precondition", "This promo code has expired.");
    if (p.limit) {
      const used = await db.collection("bookings").where("promoCode", "==", code).get();
      if (used.docs.filter((d) => !["refunded", "cancelled"].includes(d.data().status)).length >= p.limit)
        throw new HttpsError("failed-precondition", "This promo code has been fully used.");
    }
    const discount = Math.min(subtotal, p.type === "percent" ? (subtotal * p.value) / 100 : p.value);
    const rate = subtotal > 0 ? discount / subtotal : 0;
    for (const i of priced) {
      i.discount = dollars(cents(i.price * rate));
      i.amount = dollars(cents(i.price) - cents(i.discount));
    }
  }

  const afterPromo = priced.reduce((s, i) => s + cents(i.amount), 0);
  const credit = useCredit ? Math.min(cents(customer.credit ?? 0), afterPromo) : 0;
  const achFee = method === "ach" && afterPromo - credit > 0 ? cents(pay.achFee ?? 0) : 0;
  const totalCents = afterPromo - credit + achFee;

  const ref = db.collection("checkouts").doc();
  const checkout: Checkout = {
    customerId: uid,
    items: priced,
    promoCode: code,
    creditUsed: dollars(credit),
    method,
    achFee: dollars(achFee),
    total: dollars(totalCents),
    status: "awaiting_payment",
    createdAt: FieldValue.serverTimestamp(),
  };

  // Fully covered by account credit: book straight away, no Stripe needed.
  if (totalCents === 0) {
    await ref.set(checkout);
    await db.runTransaction((tx) => fulfil(tx, ref.id, "paid"));
    return { checkoutId: ref.id, status: "confirmed" };
  }

  // Stripe customer for this family (lets cards be saved for one-tap checkout).
  const s = stripe();
  let stripeCustomerId: string | undefined = customer.stripeCustomerId;
  if (!stripeCustomerId) {
    const sc = await s.customers.create({ email: customer.email, name: customer.name, metadata: { uid } });
    stripeCustomerId = sc.id;
    await db.doc(`customers/${uid}`).update({ stripeCustomerId });
  }

  const intent = await s.paymentIntents.create(
    {
      amount: totalCents,
      currency: "usd",
      customer: stripeCustomerId,
      payment_method_types: method === "ach" ? ["us_bank_account"] : ["card"],
      setup_future_usage: "off_session",
      description: `Aspen Tennis Academy: ${priced.map((i) => i.title).join(", ")}`.slice(0, 900),
      metadata: { checkoutId: ref.id, uid },
    },
    { idempotencyKey: `checkout-${ref.id}` },
  );
  const ephemeralKey = await s.ephemeralKeys.create({ customer: stripeCustomerId }, { apiVersion: "2025-08-27.basil" });
  await ref.set({ ...checkout, paymentIntentId: intent.id });

  return {
    checkoutId: ref.id,
    status: "requires_payment",
    paymentIntentClientSecret: intent.client_secret,
    customerId: stripeCustomerId,
    ephemeralKey: ephemeralKey.secret,
    total: dollars(totalCents),
  };
});

/**
 * Create the bookings for a checkout (once), inside a transaction.
 * paymentState "processing" is used for ACH, which takes a few days to clear.
 */
async function fulfil(tx: Transaction, checkoutId: string, paymentState: "processing" | "paid") {
  const ref = db.doc(`checkouts/${checkoutId}`);
  const snap = await tx.get(ref);
  const c = snap.data() as Checkout | undefined;
  if (!c) throw new Error(`Checkout ${checkoutId} not found`);

  if (c.status === "fulfilled" || c.status === "processing") {
    // Bookings already exist (ACH moved from processing to paid): just update their payment state.
    for (const id of c.bookingIds ?? []) tx.update(db.doc(`bookings/${id}`), { paymentState });
    tx.update(ref, { status: paymentState === "paid" ? "fulfilled" : "processing" });
    return;
  }

  const custRef = db.doc(`customers/${c.customerId}`);
  const cust = (await tx.get(custRef)).data();
  const created = new Date().toISOString().slice(0, 10);
  const ids: string[] = [];
  c.items.forEach((it, i) => {
    const id = `${checkoutId}-${i}`;
    ids.push(id);
    tx.set(db.doc(`bookings/${id}`), {
      id,
      sessionId: it.sessionId,
      customerId: c.customerId,
      playerName: it.playerName,
      amount: it.amount,
      discount: it.discount,
      promoCode: c.promoCode,
      method: c.method,
      status: "confirmed",
      checkedIn: false,
      createdAt: created,
      paymentIntentId: c.paymentIntentId,
      paymentState,
    });
  });
  if (c.creditUsed > 0 && cust) tx.update(custRef, { credit: Math.max(0, dollars(cents(cust.credit ?? 0) - cents(c.creditUsed))) });
  tx.update(ref, { status: paymentState === "paid" ? "fulfilled" : "processing", bookingIds: ids });
}

/** After booking, take the player off any waitlist for that class. */
async function clearWaitlist(checkoutId: string) {
  const c = (await db.doc(`checkouts/${checkoutId}`).get()).data() as Checkout | undefined;
  if (!c) return;
  for (const it of c.items) {
    const w = await db.collection("waitlist").where("sessionId", "==", it.sessionId).where("playerName", "==", it.playerName).get();
    await Promise.all(w.docs.map((d) => d.ref.delete()));
  }
}

// ---------------------------------------------------------------------------
// stripeWebhook: Stripe calls this URL when a payment changes.
// ---------------------------------------------------------------------------
export const stripeWebhook = onRequest({ secrets: [STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET] }, async (req, res) => {
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(req.rawBody, req.headers["stripe-signature"] as string, STRIPE_WEBHOOK_SECRET.value());
  } catch (e) {
    logger.warn("Bad Stripe signature", e);
    res.status(400).send("Bad signature");
    return;
  }

  const intent = event.data.object as Stripe.PaymentIntent;
  const checkoutId = intent?.metadata?.checkoutId;
  if (!checkoutId) {
    res.json({ ignored: true });
    return;
  }

  try {
    if (event.type === "payment_intent.processing") {
      await db.runTransaction((tx) => fulfil(tx, checkoutId, "processing"));
      await clearWaitlist(checkoutId);
    } else if (event.type === "payment_intent.succeeded") {
      await db.runTransaction((tx) => fulfil(tx, checkoutId, "paid"));
      await clearWaitlist(checkoutId);
    } else if (event.type === "payment_intent.payment_failed" || event.type === "payment_intent.canceled") {
      await db.runTransaction(async (tx) => {
        const ref = db.doc(`checkouts/${checkoutId}`);
        const c = (await tx.get(ref)).data() as Checkout | undefined;
        if (!c) return;
        const custRef = db.doc(`customers/${c.customerId}`);
        const cust = c.status === "processing" && c.creditUsed > 0 ? (await tx.get(custRef)).data() : undefined;
        // ACH that bounced after we held the spot: cancel those bookings and give any credit back.
        for (const id of c.bookingIds ?? []) tx.update(db.doc(`bookings/${id}`), { status: "cancelled", paymentState: "failed", checkedIn: false });
        if (cust) tx.update(custRef, { credit: dollars(cents(cust.credit ?? 0) + cents(c.creditUsed)) });
        tx.update(ref, { status: "failed" });
      });
    }
    res.json({ received: true });
  } catch (e) {
    logger.error("Webhook handling failed", e);
    res.status(500).send("Error");
  }
});

// ---------------------------------------------------------------------------
// refundBookings: staff only.
// ---------------------------------------------------------------------------
export const refundBookings = onCall({ secrets: [STRIPE_SECRET_KEY] }, async (req) => {
  await requireAdmin(req.auth?.uid);
  const { bookingIds, approveRequest = false } = (req.data ?? {}) as { bookingIds?: string[]; approveRequest?: boolean };
  if (!Array.isArray(bookingIds) || bookingIds.length === 0) throw new HttpsError("invalid-argument", "No bookings given.");

  let refunded = 0;
  const failures: string[] = [];
  for (const id of bookingIds) {
    const ref = db.doc(`bookings/${id}`);
    const b = (await ref.get()).data();
    if (!b || !activeStatus(b.status)) continue;
    try {
      if (b.paymentIntentId && b.amount > 0) {
        await stripe().refunds.create(
          { payment_intent: b.paymentIntentId, amount: cents(b.amount), metadata: { bookingId: id } },
          { idempotencyKey: `refund-${id}` },
        );
      }
      const patch: Record<string, unknown> = { status: "refunded", checkedIn: false };
      if (approveRequest && b.cancelRequest) patch.cancelRequest = { ...b.cancelRequest, state: "approved" };
      await ref.update(patch);
      refunded++;
    } catch (e) {
      logger.error(`Refund failed for ${id}`, e);
      failures.push(b.playerName ?? id);
    }
  }
  if (failures.length) throw new HttpsError("internal", `Refund failed for ${failures.join(", ")}. Check Stripe and try again.`);
  return { refunded };
});

// ---------------------------------------------------------------------------
// deleteMyAccount: a family deletes their own account from the app.
// Booking and payment history is kept for the academy's records, without personal details.
// ---------------------------------------------------------------------------
export const deleteMyAccount = onCall(async (req) => {
  const uid = req.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Please sign in.");

  const waits = await db.collection("waitlist").where("customerId", "==", uid).get();
  const books = await db.collection("bookings").where("customerId", "==", uid).get();
  const batch = db.batch();
  waits.docs.forEach((d) => batch.delete(d.ref));
  books.docs.forEach((d) => batch.update(d.ref, { customerId: "deleted-account", note: "Account deleted by the family" }));
  batch.delete(db.doc(`customers/${uid}`));
  await batch.commit();
  await getAuth().deleteUser(uid);
  return { deleted: true };
});
