import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarPlus, ChevronRight, Clock, MapPin, QrCode } from "lucide-react";
import { useAppState } from "../context/AppState";
import { classKey, useData } from "../data/store";
import { cn, formatCurrency } from "../lib/utils";
import type { Session } from "../data/mockData";

function daysUntil(from: string, to: string) {
  return Math.round((new Date(to + "T00:00:00").getTime() - new Date(from + "T00:00:00").getTime()) / 86400000);
}
function shortDay(iso: string) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

type Slide =
  | { kind: "booked"; key: string; bookingId: string; s: Session; who: string; when: string }
  | { kind: "open"; key: string; s: Session; spots: number | null; full: boolean };

/**
 * The swipeable card at the top of Home. First every family booking that is
 * coming up (soonest first, with the pass one tap away), then the classes that
 * still have room, soonest first, so the next booking is always in reach.
 */
export function HomeCarousel() {
  const navigate = useNavigate();
  const { upcoming, getSession, getMember, recordFor } = useAppState();
  const { classes, today, bookedCount, isFull } = useData();
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  const slides = useMemo<Slide[]>(() => {
    const booked = upcoming
      .map((u) => ({ u, s: getSession(u.sessionId), m: getMember(u.memberId) }))
      .filter((x) => x.s && x.m && (!x.s.date || x.s.date >= today))
      .filter((x) => {
        const r = recordFor(x.u.sessionId, x.u.memberId);
        return !r || r.status === "confirmed";
      })
      .sort((a, b) => {
        if (!!a.s!.date !== !!b.s!.date) return a.s!.date ? -1 : 1;
        return classKey(a.s!).localeCompare(classKey(b.s!));
      })
      .map<Slide>((x) => ({ kind: "booked", key: `b-${x.u.id}`, bookingId: x.u.id, s: x.s!, who: x.m!.name.split(" ")[0], when: x.u.when }));
    const bookedIds = new Set(upcoming.map((u) => u.sessionId));
    const open = classes
      .filter((s) => s.type === "adult" && s.date && s.date >= today && s.status === "open" && !bookedIds.has(s.id))
      .sort((a, b) => classKey(a).localeCompare(classKey(b)))
      .slice(0, 8)
      .map<Slide>((s) => ({ kind: "open", key: `o-${s.id}`, s, full: isFull(s.id), spots: s.capacity ? Math.max(0, s.capacity - bookedCount(s.id)) : null }));
    return [...booked, ...open];
  }, [upcoming, classes, today, getSession, getMember, recordFor, bookedCount, isFull]);

  const go = (i: number) => {
    const el = track.current;
    if (!el) return;
    const child = el.children[i] as HTMLElement | undefined;
    if (child) el.scrollTo({ left: child.offsetLeft - el.offsetLeft, behavior: "smooth" });
  };

  // Gentle auto-advance; stops for a while once the user touches it.
  useEffect(() => {
    if (paused || slides.length < 2) return;
    const t = window.setTimeout(() => go((active + 1) % slides.length), 5000);
    return () => window.clearTimeout(t);
  }, [active, paused, slides.length]);

  useEffect(() => {
    if (!paused) return;
    const t = window.setTimeout(() => setPaused(false), 12000);
    return () => window.clearTimeout(t);
  }, [paused]);

  const onScroll = () => {
    const el = track.current;
    if (!el || !el.children.length) return;
    const w = (el.children[0] as HTMLElement).offsetWidth + 12;
    setActive(Math.min(slides.length - 1, Math.round(el.scrollLeft / w)));
  };

  if (!slides.length) return null;
  const firstBooked = slides.findIndex((x) => x.kind === "booked");

  return (
    <div className="mt-6">
      <div
        ref={track}
        onScroll={onScroll}
        onPointerDown={() => setPaused(true)}
        className="no-scrollbar -mx-6 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-6 px-6"
      >
        {slides.map((x, i) => {
          if (x.kind === "booked") {
            const d = x.s.date ? daysUntil(today, x.s.date) : null;
            return (
              <div
                key={x.key}
                onClick={() => navigate(`/pass/${x.bookingId}`)}
                className="relative w-[88%] shrink-0 snap-start cursor-pointer overflow-hidden rounded-3xl bg-navy-900 p-5 text-white shadow-[var(--shadow-float)]"
              >
                <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-ball/20 blur-2xl" />
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-ball">
                  {i === firstBooked ? "Next on court" : "Booked"} · {x.who}
                </p>
                <p className="mt-2 line-clamp-2 text-[19px] font-extrabold leading-tight">{x.s.title}</p>
                <p className="mt-0.5 text-[12.5px] text-white/70">{x.when}</p>
                <div className="mt-4 flex items-end justify-between">
                  <div>
                    {d !== null ? (
                      <>
                        <p className="text-[30px] font-extrabold leading-none">{d <= 0 ? "Today" : d === 1 ? "Tomorrow" : d}</p>
                        {d > 1 && <p className="mt-1 text-[12px] text-white/70">days to go</p>}
                      </>
                    ) : (
                      <p className="text-[15px] font-bold leading-tight">Program<br /><span className="text-[12px] font-medium text-white/70">{x.s.schedule}</span></p>
                    )}
                  </div>
                  <span className="flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-[13px] font-semibold text-navy-900">
                    <QrCode size={15} /> Show pass
                  </span>
                </div>
              </div>
            );
          }
          return (
            <div
              key={x.key}
              onClick={() => navigate(`/session/${x.s.id}`)}
              className="relative w-[88%] shrink-0 snap-start cursor-pointer overflow-hidden rounded-3xl bg-gradient-to-br from-pine-600 to-navy-800 p-5 text-white shadow-[var(--shadow-float)]"
            >
              <div className="absolute -bottom-10 -right-6 h-32 w-32 rounded-full bg-white/10 blur-xl" />
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/80">
                  {x.full ? "Full · join the waitlist" : x.spots !== null && x.spots <= 3 ? `Only ${x.spots} spot${x.spots === 1 ? "" : "s"} left` : "Open to book"}
                </p>
                {x.s.level && <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold">Level {x.s.level}</span>}
              </div>
              <p className="mt-2 line-clamp-2 text-[19px] font-extrabold leading-tight">{x.s.title}</p>
              <div className="mt-1.5 flex flex-col gap-0.5 text-[12px] text-white/80">
                <span className="flex items-center gap-1.5"><Clock size={12} /> {shortDay(x.s.date!)} · {x.s.startTime}</span>
                <span className="flex items-center gap-1.5"><MapPin size={12} /> {x.s.location}</span>
              </div>
              <div className="mt-3.5 flex items-end justify-between">
                <p className="text-[24px] font-extrabold leading-none">{formatCurrency(x.s.price)}</p>
                <span className="flex items-center gap-1.5 rounded-xl bg-ball px-4 py-2.5 text-[13px] font-bold text-navy-900">
                  <CalendarPlus size={15} /> {x.full ? "Waitlist" : "Book now"}
                </span>
              </div>
            </div>
          );
        })}
        <div
          onClick={() => navigate("/book")}
          className="flex w-[40%] shrink-0 snap-start cursor-pointer flex-col items-center justify-center rounded-3xl border border-dashed border-ink-300 text-center text-[13px] font-semibold text-navy-900"
        >
          See full schedule <ChevronRight size={16} className="mt-1 text-pine-600" />
        </div>
      </div>
      <div className="mt-3 flex items-center justify-center gap-1.5">
        {slides.map((x, i) => (
          <button
            key={x.key}
            aria-label={`Slide ${i + 1}`}
            onClick={() => { setPaused(true); go(i); }}
            className={cn(
              "h-1.5 rounded-full transition-all",
              i === active ? "w-5" : "w-1.5",
              x.kind === "booked" ? (i === active ? "bg-navy-900" : "bg-navy-900/25") : i === active ? "bg-pine-600" : "bg-pine-600/30"
            )}
          />
        ))}
      </div>
    </div>
  );
}
