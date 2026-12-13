# Aspen backend (Firebase + Stripe)

## Pieces

- **Admin dashboard**: this React app at `#/admin`. Once `src/lib/firebaseConfig.ts` has real values, it signs in with Firebase Auth and reads and writes Firestore live. The player screens in this repo stay a demo (saved in the browser) until the Flutter app replaces them.
- **Firestore**: the database. Rules are in `firestore.rules`.
- **Cloud Functions** (`functions/`): payments, refunds and account deletion. They need the Blaze plan.
- **Stripe**: card and ACH (US bank account) payments.

## Firestore collections

| Collection | Document ID | What it holds |
|---|---|---|
| `classes` | class id | One class or program: title, date, startTime, endTime, location, coach, price, capacity, level, tag, status (`open`, `cancelled`, `draft`) |
| `bookings` | booking id | One player in one class: sessionId, customerId, playerName, amount, discount, promoCode, method, status (`confirmed`, `refunded`, `credited`, `cancelled`), checkedIn, paymentIntentId, paymentState, cancelRequest |
| `customers` | Firebase uid for app users | One family: name, email, phone, players[], credit, stripeCustomerId |
| `promos` | the code, e.g. `FALL5` | type (`percent`, `amount`), value, active, limit, expires |
| `waitlist` | entry id | sessionId, customerId, playerName, createdAt |
| `settings` | `main` | Lists, booking rules, messages, payments, About page, offer banner, legal text |
| `admins` | staff uid | Anyone listed here can use the admin dashboard. Add staff in the Firebase console only. |
| `checkouts` | checkout id | Written by Cloud Functions while a payment is in progress |

## Who can do what (security rules)

- Anyone can read `classes` and `settings`, because the schedule is public.
- A signed-in family can read and edit its own `customers/{uid}` document, but not its credit. It can read its own bookings, join or leave a waitlist, and add a cancellation request to its own booking.
- New bookings, refunds and payments are written only by Cloud Functions.
- Staff (`admins/{uid}`) can read and change everything.

## Cloud Functions the Flutter app will call

All of these are callable functions in region `us-central1`.

**`createCheckout`**: `{ items: [{ sessionId, playerName }], promoCode?, method: "card" | "ach", useCredit?: true }`

The server re-prices everything, checks capacity, duplicates and the promo code, and applies account credit.

- If credit covers everything, it returns `{ status: "confirmed", checkoutId }`.
- Otherwise it returns `{ status: "requires_payment", checkoutId, paymentIntentClientSecret, customerId, ephemeralKey, total }`. Pass these to `flutter_stripe`'s PaymentSheet.

When Stripe confirms the payment, the `stripeWebhook` function creates the bookings. The app can watch `checkouts/{checkoutId}` until `status` is `fulfilled`, or `processing` for ACH.

**`deleteMyAccount`**: `{}`

Deletes the family profile, waitlist entries and login. Bookings are kept for the academy's records under `customerId: "deleted-account"`.

**`refundBookings`** (staff only): `{ bookingIds: string[], approveRequest?: boolean }`

The admin dashboard calls this when a refund is chosen.

## Stripe webhook

URL: `https://us-central1-aspen-tennis-academy.cloudfunctions.net/stripeWebhook`

Events to send:

- `payment_intent.succeeded`
- `payment_intent.processing`
- `payment_intent.payment_failed`
- `payment_intent.canceled`

## Secrets (set from your terminal, never in code)

```
firebase functions:secrets:set STRIPE_SECRET_KEY
firebase functions:secrets:set STRIPE_WEBHOOK_SECRET
```

## Testing locally (optional)

Run `firebase emulators:start` and open the site with `?emulator=1` added to the address.
