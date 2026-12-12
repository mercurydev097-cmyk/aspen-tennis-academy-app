import { useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Calendar, ChevronRight, Clock, Info, MapPin, Repeat } from "lucide-react";
import qrcode from "qrcode-generator";
import { BrandLogo } from "../components/BrandLogo";
import { useAppState } from "../context/AppState";
import { formatLongDate } from "../data/mockData";

export function Pass() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { upcoming, getSession, getMember, recordFor } = useAppState();
  const booking = upcoming.find((u) => u.id === id);
  const session = booking ? getSession(booking.sessionId) : undefined;
  const member = booking ? getMember(booking.memberId) : undefined;

  const svg = useMemo(() => {
    if (!booking) return "";
    const q = qrcode(0, "M");
    q.addData(`ASPEN|${booking.id}|${booking.sessionId}|${booking.memberId}`);
    q.make();
    return q.createSvgTag({ cellSize: 6, margin: 0, scalable: true });
  }, [booking]);

  if (!booking || !session || !member) {
    return <div className="flex min-h-full items-center justify-center p-8 text-ink-500">Pass not found.</div>;
  }
  const rec = recordFor(booking.sessionId, booking.memberId);
  const cancelledAs = rec?.status === "refunded" ? "refunded" : rec?.status === "credited" ? "credited" : rec?.status === "cancelled" ? "cancelled" : null;
  const pending = rec?.status === "confirmed" && rec.cancelRequest?.state === "pending";
  const declined = rec?.status === "confirmed" && rec.cancelRequest?.state === "declined";
  const program = !session.date;

  return (
    <div className="flex min-h-full flex-col bg-navy-900 px-6 pb-10 pt-14 text-white">
      <button onClick={() => navigate(-1)} className="mb-6 flex h-9 w-9 items-center justify-center rounded-full bg-white/10">
        <ArrowLeft size={16} />
      </button>
      <div className="flex flex-1 items-center">
      <motion.div
        initial={{ opacity: 0, y: 40, rotateX: 20 }}
        animate={{ opacity: 1, y: 0, rotateX: 0 }}
        transition={{ type: "spring", stiffness: 120, damping: 16 }}
        className="w-full overflow-hidden rounded-3xl bg-white text-navy-900 shadow-[var(--shadow-float)]"
      >
        <div className="flex items-center gap-3 bg-pine-600 px-6 py-4 text-white">
          <BrandLogo size={26} className="!rounded-xl !px-2 !py-1 shadow-none" />
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/70">Check-in pass</p>
            <p className="text-[15px] font-extrabold leading-tight">{session.title}</p>
          </div>
        </div>
        <div className="flex flex-col items-center px-6 pb-4 pt-6">
          {cancelledAs ? (
            <div className="flex h-52 w-52 flex-col items-center justify-center rounded-2xl bg-ink-100 text-center">
              <p className="text-[15px] font-extrabold text-navy-900">Booking cancelled</p>
              <p className="mt-1 px-4 text-[12px] text-ink-500">
                {cancelledAs === "refunded" ? "Refunded to your original payment method." : cancelledAs === "credited" ? "Added to your account as credit." : "This pass is no longer valid."}
              </p>
            </div>
          ) : (
          <motion.div
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="w-52 rounded-2xl border border-ink-200 p-3"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
          )}
          {!cancelledAs && (
            <p className="mt-3 text-center text-[12px] text-ink-500">
              {program ? "Show this code each day you arrive. It works for every day of this program." : "Show this code to your coach when you arrive"}
            </p>
          )}
        </div>
        <div className="mx-5 border-t border-dashed border-ink-200" />
        <div className="space-y-2.5 px-6 py-5 text-[13px]">
          <p className="text-[16px] font-bold">{member.name}</p>
          {session.date && (
            <p className="flex items-center gap-2 text-ink-500"><Calendar size={14} /> {formatLongDate(session.date)}</p>
          )}
          <p className="flex items-center gap-2 text-ink-500"><Clock size={14} /> {session.time}</p>
          <p className="flex items-center gap-2 text-ink-500"><MapPin size={14} /> {session.location}</p>
          {program && <p className="flex items-center gap-2 text-ink-500"><Repeat size={14} /> {session.schedule}</p>}
        </div>
      </motion.div>
      </div>

      {pending && (
        <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-white/10 p-4 text-[12.5px] text-white/85">
          <Info size={16} className="mt-0.5 shrink-0 text-ball" />
          <p>You asked to cancel this booking ({rec!.cancelRequest!.wants === "refund" ? "refund" : "account credit"}). The academy will review it shortly. Your spot stays booked until then.</p>
        </div>
      )}
      {declined && (
        <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-white/10 p-4 text-[12.5px] text-white/85">
          <Info size={16} className="mt-0.5 shrink-0 text-ball" />
          <p>Your cancellation request was not approved, so this booking is still active. Contact the academy from Help &amp; support if you have questions.</p>
        </div>
      )}

      <div className="mt-4 flex flex-col gap-2.5">
        <button onClick={() => navigate(`/session/${session.id}`)} className="flex items-center justify-between rounded-2xl bg-white/10 px-4 py-3.5 text-[14px] font-semibold">
          Class details <ChevronRight size={16} className="text-white/60" />
        </button>
        {!cancelledAs && !pending && (
          <button onClick={() => navigate(`/cancel/${booking.id}`)} className="py-2 text-center text-[12.5px] font-medium text-white/55 underline">
            Can't make it? Request a cancellation
          </button>
        )}
      </div>
    </div>
  );
}
