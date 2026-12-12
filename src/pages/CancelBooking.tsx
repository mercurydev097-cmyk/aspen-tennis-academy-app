import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, CreditCard, Wallet } from "lucide-react";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { ScreenHeader } from "../components/layout/ScreenHeader";
import { useAppState } from "../context/AppState";
import { useData } from "../data/store";
import { cn, formatCurrency } from "../lib/utils";
import type { Session } from "../data/mockData";

const REASONS = ["Schedule conflict", "Injury or illness", "Weather", "Booked by mistake", "Other"];

/** Hours from "now" (the demo date at the current clock time) to the class start. */
function hoursUntil(s: Session, today: string) {
  if (!s.date || !s.startTime) return Infinity;
  const m = s.startTime.match(/(\d+):(\d+)\s*(AM|PM)/i);
  if (!m) return Infinity;
  let h = Number(m[1]) % 12;
  if (m[3].toUpperCase() === "PM") h += 12;
  const start = new Date(`${s.date}T${String(h).padStart(2, "0")}:${m[2]}:00`).getTime();
  const now = new Date();
  const demoNow = new Date(`${today}T${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:00`).getTime();
  return (start - demoNow) / 3600000;
}

export function CancelBooking() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { upcoming, getSession, getMember, recordFor } = useAppState();
  const { settings, today, requestCancel } = useData();
  const booking = upcoming.find((u) => u.id === id);
  const session = booking ? getSession(booking.sessionId) : undefined;
  const member = booking ? getMember(booking.memberId) : undefined;
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [wants, setWants] = useState<"refund" | "credit">("refund");
  const [sent, setSent] = useState(false);

  if (!booking || !session || !member) {
    return <div className="flex min-h-full items-center justify-center p-8 text-ink-500">Booking not found.</div>;
  }
  const rec = recordFor(booking.sessionId, booking.memberId);
  const paid = rec?.amount ?? session.price;
  const hours = hoursUntil(session, today);
  const late = hours < settings.cancelCutoffHours;

  const submit = () => {
    requestCancel(
      { sessionId: session.id, customerId: "c-sarah", playerName: member.name, amount: paid, method: rec?.method },
      { reason, note: note.trim() || undefined, wants, lateRequest: late },
    );
    setSent(true);
  };

  if (sent) {
    return (
      <div className="flex min-h-full flex-col items-center justify-center px-8 text-center">
        <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 200, damping: 14 }}>
          <CheckCircle2 size={56} className="text-pine-600" />
        </motion.div>
        <h1 className="mt-4 text-[22px] font-extrabold text-navy-900">Request sent</h1>
        <p className="mt-2 text-[13.5px] leading-relaxed text-ink-500">
          The academy will review your request and you will get an email once it is approved. Your spot stays booked until then, so you can still attend if your plans change.
        </p>
        <Button fullWidth className="mt-8" onClick={() => navigate(`/pass/${booking.id}`, { replace: true })}>Back to pass</Button>
      </div>
    );
  }

  return (
    <div className="px-6 pb-10 pt-10">
      <ScreenHeader title="Cancel booking" onBack={() => navigate(-1)} />

      <Card className="p-4">
        <p className="text-[11px] font-bold uppercase tracking-wide text-ink-500">{member.name}</p>
        <p className="mt-1 text-[15px] font-semibold text-navy-900">{session.title}</p>
        <p className="text-[12.5px] text-ink-500">{booking.when}</p>
        <p className="mt-2 text-[13px] text-navy-900">Paid <span className="font-bold">{formatCurrency(paid)}</span></p>
      </Card>

      <div className={cn("mt-4 rounded-2xl p-4 text-[12.5px] leading-relaxed", late ? "bg-red-50 text-red-700" : "bg-ink-100 text-ink-500")}>
        {late && (
          <p className="mb-1.5 flex items-center gap-1.5 font-bold"><AlertTriangle size={14} /> Less than {settings.cancelCutoffHours} hours to class</p>
        )}
        <p>{settings.cancelPolicy}</p>
        {late && <p className="mt-1.5">You can still send a request. The academy decides on late cancellations.</p>}
      </div>

      <p className="mb-2 mt-6 text-[11px] font-bold uppercase tracking-wide text-ink-500">Why are you cancelling?</p>
      <div className="flex flex-wrap gap-2">
        {REASONS.map((r) => (
          <button
            key={r}
            onClick={() => setReason(r)}
            className={cn("rounded-full border px-3.5 py-2 text-[12.5px] font-semibold", reason === r ? "border-navy-900 bg-navy-900 text-white" : "border-ink-200 bg-white text-navy-900")}
          >
            {r}
          </button>
        ))}
      </div>
      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Anything the academy should know (optional)"
        rows={3}
        className="mt-3 w-full rounded-2xl border border-ink-200 bg-white p-3.5 text-[13.5px] text-navy-900 outline-none focus:border-navy-900"
      />

      <p className="mb-2 mt-6 text-[11px] font-bold uppercase tracking-wide text-ink-500">How would you like your money back?</p>
      <div className="flex flex-col gap-2.5">
        {([
          ["refund", CreditCard, "Refund", "Back to your original payment method in 5 to 10 business days"],
          ["credit", Wallet, "Account credit", "Use it on your next booking, usually approved faster"],
        ] as const).map(([v, Icon, title, sub]) => (
          <button
            key={v}
            onClick={() => setWants(v)}
            className={cn("flex items-center gap-3 rounded-2xl border-2 bg-white p-3.5 text-left", wants === v ? "border-navy-900" : "border-transparent shadow-[var(--shadow-card)]")}
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-ink-100"><Icon size={17} className="text-navy-900" /></div>
            <div className="flex-1">
              <p className="text-[14px] font-semibold text-navy-900">{title}</p>
              <p className="text-[12px] text-ink-500">{sub}</p>
            </div>
          </button>
        ))}
      </div>

      <Button fullWidth className="mt-8" disabled={!reason} onClick={submit}>Send cancellation request</Button>
      <button onClick={() => navigate(-1)} className="mt-3 w-full py-2 text-center text-[13px] font-semibold text-pine-600">Keep my booking</button>
    </div>
  );
}
