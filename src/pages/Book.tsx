import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronDown, ChevronLeft, ChevronRight, Clock, MapPin, Sparkles, UserRound } from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Card } from "../components/ui/Card";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { formatLongDate, type ProgramType, type Session } from "../data/mockData";
import { classKey, useData } from "../data/store";
import { cn, formatCurrency } from "../lib/utils";

// Weeks run Sunday to Saturday, like the Momence schedule. Built from the classes the admin has published.
function sundayOf(isoDate: string) {
  const d = new Date(`${isoDate}T12:00:00`);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay());
}
const DOW = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

function iso(d: Date) {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

function weekDays(start: Date) {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    return { iso: iso(d), dow: DOW[d.getDay()], num: d.getDate() };
  });
}

type PastStatus = { label: string; tone: "green" | "blue" | "gray" | "red" };

function ClassCard({ s, onOpen, full, spots, past }: { s: Session; onOpen: () => void; full: boolean; spots: number | null; past?: PastStatus }) {
  const cancelled = s.status === "cancelled";
  const blocked = cancelled && !past;
  return (
    <Card
      onClick={blocked ? undefined : onOpen}
      className={cn("flex gap-3 p-4", blocked ? "opacity-60" : "cursor-pointer", past && "bg-white/70")}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone="pine">Class</Badge>
          {s.level && <Badge tone="gold">Level {s.level}</Badge>}
        </div>
        <p className="mt-1.5 text-[15px] font-semibold leading-snug text-navy-900">{s.title}</p>
        <p className="mt-0.5 flex items-center gap-1 text-[12px] text-ink-500">
          <UserRound size={12} /> {s.coach}
        </p>
        {s.program && <p className="mt-1 text-[12px] text-ink-500">{s.program}</p>}
        <div className="mt-2.5 flex flex-col gap-1 text-[12px] text-ink-500">
          <span className="flex items-center gap-1.5">
            <Clock size={12} /> {s.time} · {s.durationMin} min
          </span>
          <span className="flex items-center gap-1.5">
            <MapPin size={12} /> {s.location}
          </span>
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end justify-between">
        <span className={cn("text-[16px] font-bold", past ? "text-ink-400" : "text-navy-900")}>{formatCurrency(s.price)}</span>
        {past ? (
          <span
            className={cn(
              "rounded-xl px-3 py-2 text-[11.5px] font-bold",
              past.tone === "green" && "bg-pine-50 text-pine-600",
              past.tone === "blue" && "bg-gold-50 text-gold-500",
              past.tone === "red" && "bg-red-50 text-red-600",
              past.tone === "gray" && "bg-ink-100 text-ink-500"
            )}
          >
            {past.label}
          </span>
        ) : (
        <span
          className={cn(
            "rounded-xl px-3.5 py-2 text-[12px] font-semibold",
            blocked ? "bg-ink-200 text-ink-500" : "bg-navy-900 text-white"
          )}
        >
          {cancelled ? "Cancelled" : full ? "Waitlist" : "Book now"}
        </span>
        )}
        {!past && !cancelled && !full && spots !== null && spots <= 3 && (
          <span className="mt-1 text-[11px] font-bold text-gold-500">{spots} spot{spots === 1 ? "" : "s"} left</span>
        )}
      </div>
    </Card>
  );
}

export function Book() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<ProgramType>("adult");
  const [weekIdx, setWeekIdx] = useState(-1); // -1 = the week that contains today
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [location, setLocation] = useState<string>("all");
  const [tag, setTag] = useState<string>("all");
  const [view, setView] = useState<"upcoming" | "past">("upcoming");

  const { classes, settings, isFull, bookedCount, today, bookings } = useData();
  const monthAgo = useMemo(() => {
    const d = new Date(`${today}T12:00:00`);
    d.setDate(d.getDate() - 31);
    return iso(d);
  }, [today]);
  const adult = useMemo(
    () =>
      classes
        .filter((s) => s.type === "adult" && s.status !== "draft" && s.date)
        .sort((a, b) => classKey(a).localeCompare(classKey(b))),
    [classes]
  );
  const junior = useMemo(() => classes.filter((s) => s.type === "junior" && s.status !== "draft"), [classes]);
  const datesWithClasses = useMemo(() => new Set(adult.map((s) => s.date)), [adult]);
  const weekStarts = useMemo(() => {
    if (!adult.length) return [sundayOf("2026-10-23")];
    const first = sundayOf(adult[0].date!);
    const last = sundayOf(adult[adult.length - 1].date!);
    const out: Date[] = [];
    for (let d = first; d <= last; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7)) out.push(d);
    return out;
  }, [adult]);
  const todayWeek = Math.max(0, weekStarts.findIndex((w) => iso(w) === iso(sundayOf(today))));
  const safeWeekIdx = Math.min(weekIdx < 0 ? todayWeek : weekIdx, weekStarts.length - 1);
  const days = weekDays(weekStarts[safeWeekIdx]);

  const isPast = (s: Session) => (s.date ?? "") < today;
  const filteredAdult = adult.filter(
    (s) =>
      (selectedDate ? s.date === selectedDate : view === "upcoming" ? !isPast(s) : isPast(s) && (s.date ?? "") >= monthAgo) &&
      (location === "all" || s.location === location) &&
      (tag === "all" || s.tag === tag)
  );
  if (!selectedDate && view === "past") filteredAdult.reverse();

  /** What happened with a past class, from your family's point of view. */
  const pastStatus = (s: Session): PastStatus => {
    const mine = bookings.filter((b) => b.sessionId === s.id && b.customerId === "c-sarah");
    const b = mine.find((x) => x.status === "confirmed") ?? mine[0];
    if (b?.status === "confirmed") return b.checkedIn ? { label: "Attended", tone: "green" } : { label: "Booked, no check-in", tone: "gray" };
    if (b?.status === "credited") return { label: "Cancelled, credited", tone: "blue" };
    if (b?.status === "refunded") return { label: "Cancelled, refunded", tone: "blue" };
    if (s.status === "cancelled") return { label: "Class cancelled", tone: "red" };
    return { label: "Not booked", tone: "gray" };
  };

  const grouped = useMemo(() => {
    const map = new Map<string, Session[]>();
    for (const s of filteredAdult) {
      const key = s.date ?? "";
      map.set(key, [...(map.get(key) ?? []), s]);
    }
    return Array.from(map.entries());
  }, [filteredAdult]);

  const showAll = () => {
    setSelectedDate(null);
    setLocation("all");
    setTag("all");
  };

  return (
    <div className="px-6 pb-8 pt-14">
      <h1 className="text-[26px] font-extrabold text-navy-900">Book a Session</h1>
      <p className="mt-1 text-[13px] text-ink-500">Find your next way to play.</p>

      <div className="mt-6">
        <SegmentedControl
          value={filter}
          onChange={setFilter}
          options={[
            { label: "Adult", value: "adult" },
            { label: "Junior", value: "junior" },
          ]}
        />
      </div>

      {filter === "adult" && (
        <>
          <p className="mt-4 text-center text-[11px] font-medium text-ink-500">
            Times shown in Central time (Chicago, GMT-5)
          </p>

          <div className="mt-3 flex items-center gap-1">
            <button
              aria-label="Previous week"
              disabled={safeWeekIdx === 0}
              onClick={() => setWeekIdx(safeWeekIdx - 1)}
              className="flex h-8 w-8 items-center justify-center rounded-full text-navy-900 disabled:text-ink-300"
            >
              <ChevronLeft size={18} />
            </button>
            <div className="grid flex-1 grid-cols-7 gap-1">
              {days.map((d) => {
                const has = datesWithClasses.has(d.iso);
                const active = selectedDate === d.iso;
                return (
                  <button
                    key={d.iso}
                    disabled={!has}
                    onClick={() => setSelectedDate(active ? null : d.iso)}
                    className={cn(
                      "flex flex-col items-center rounded-xl py-1.5 transition-colors",
                      active ? "bg-navy-900 text-white" : has ? (d.iso < today ? "text-ink-400" : "text-navy-900") : "text-ink-300",
                      d.iso === today && !active && "ring-1 ring-pine-500"
                    )}
                  >
                    <span className="text-[9px] font-bold tracking-wide">{d.dow}</span>
                    <span className="text-[14px] font-semibold">{d.num}</span>
                    <span
                      className={cn(
                        "mt-0.5 h-1 w-1 rounded-full",
                        has ? (active ? "bg-ball" : "bg-pine-600") : "bg-transparent"
                      )}
                    />
                  </button>
                );
              })}
            </div>
            <button
              aria-label="Next week"
              disabled={safeWeekIdx === weekStarts.length - 1}
              onClick={() => setWeekIdx(safeWeekIdx + 1)}
              className="flex h-8 w-8 items-center justify-center rounded-full text-navy-900 disabled:text-ink-300"
            >
              <ChevronRight size={18} />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-1 rounded-full bg-ink-100 p-1">
            {(["upcoming", "past"] as const).map((v) => (
              <button
                key={v}
                onClick={() => { setView(v); setSelectedDate(null); setWeekIdx(-1); }}
                className={cn(
                  "rounded-full py-1.5 text-[12px] font-bold capitalize transition-colors",
                  view === v && !selectedDate ? "bg-white text-navy-900 shadow-sm" : "text-ink-500"
                )}
              >
                {v === "past" ? "Past (30 days)" : "Upcoming"}
              </button>
            ))}
          </div>

          <div className="mt-3 flex gap-2">
            <button
              onClick={showAll}
              className="shrink-0 rounded-full border border-ink-200 bg-white px-3.5 py-2 text-[11px] font-bold uppercase tracking-wide text-navy-900"
            >
              Show all
            </button>
            <label className="relative min-w-0 flex-1">
              <select
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full appearance-none rounded-full border border-ink-200 bg-white py-2 pl-3.5 pr-8 text-[12px] font-medium text-navy-900"
              >
                <option value="all">All locations</option>
                {settings.locations.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
              <ChevronDown size={14} className="pointer-events-none absolute right-3 top-2.5 text-ink-500" />
            </label>
            <label className="relative min-w-0 flex-1">
              <select
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                className="w-full appearance-none rounded-full border border-ink-200 bg-white py-2 pl-3.5 pr-8 text-[12px] font-medium text-navy-900"
              >
                <option value="all">All drills</option>
                {settings.tags.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <ChevronDown size={14} className="pointer-events-none absolute right-3 top-2.5 text-ink-500" />
            </label>
          </div>

          <div className="mb-3 mt-5 flex items-center justify-between">
            <span className="text-[12px] text-ink-500">
              {filteredAdult.length} {!selectedDate && view === "past" ? "past " : ""}classes
            </span>
          </div>

          {grouped.length === 0 && (
            <div className="rounded-2xl bg-ink-100 p-8 text-center text-[14px] text-ink-500">
              No classes match these filters.
            </div>
          )}

          <div className="flex flex-col gap-5">
            {grouped.map(([date, list]) => (
              <div key={date}>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-ink-500">
                  {formatLongDate(date)}
                </p>
                <div className="flex flex-col gap-3">
                  {list.map((s) => (
                    <ClassCard key={s.id} s={s} past={isPast(s) ? pastStatus(s) : undefined} full={isFull(s.id)} spots={s.capacity ? Math.max(0, s.capacity - bookedCount(s.id)) : null} onOpen={() => navigate(`/session/${s.id}`)} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {filter === "junior" && (
        <>
          <div className="mb-3 mt-6 flex items-center justify-between">
            <span className="text-[12px] text-ink-500">{junior.length} programs to explore</span>
          </div>
          <div className="flex flex-col gap-3">
            {junior.map((s) => (
              <Card
                key={s.id}
                onClick={() => navigate(`/session/${s.id}`)}
                className="flex cursor-pointer items-center gap-3.5 p-4"
              >
                <div
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                  style={{ background: "var(--color-gold-100)" }}
                >
                  <Sparkles size={18} className="text-gold-500" />
                </div>
                <div className="flex-1">
                  <Badge tone="gold">junior</Badge>
                  <p className="mt-1 text-[15px] font-semibold text-navy-900">{s.title}</p>
                  <p className="text-[12px] text-ink-500">
                    {s.schedule} · {s.time}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className="text-[14px] font-bold text-navy-900">{formatCurrency(s.price)}</span>
                  <ChevronRight size={16} className="text-ink-300" />
                </div>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
