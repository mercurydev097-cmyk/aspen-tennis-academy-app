import { useState } from "react";
import { ChevronLeft, ChevronRight, Plus, X } from "lucide-react";
import { NTRP } from "../../data/seed";
import { useData } from "../../data/store";
import { DEFAULT_BANNER } from "../../data/types";
import { DEFAULT_PRIVACY, DEFAULT_TERMS } from "../../data/legal";
import { Btn, Field, Modal, PageHeader, Panel, TextArea, TextInput } from "../ui";

function ListEditor({ label, items, onChange, inUse, onRename }: { label: string; items: string[]; onChange: (v: string[]) => void; inUse?: (v: string) => number; onRename?: (from: string, to: string) => void }) {
  const [v, setV] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const add = () => {
    const t = v.trim();
    if (!t || items.includes(t)) return;
    onChange([...items, t]);
    setV("");
  };
  const remove = (i: string) => {
    const used = inUse?.(i) ?? 0;
    if (used > 0 && !window.confirm(`"${i}" is used by ${used} class${used === 1 ? "" : "es"}. Remove it from the list anyway? Those classes keep their current value.`)) return;
    onChange(items.filter((x) => x !== i));
  };
  const saveRename = () => {
    const from = editing;
    const to = draft.trim();
    setEditing(null);
    if (!from || !to || to === from || items.includes(to)) return;
    onChange(items.map((x) => (x === from ? to : x)));
    onRename?.(from, to);
  };
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <div>
      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-ink-500">{label}</p>
      <div className="mb-2 flex flex-wrap gap-1.5">
        {items.map((i, idx) =>
          editing === i ? (
            <input
              key={i}
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={saveRename}
              onKeyDown={(e) => { if (e.key === "Enter") saveRename(); if (e.key === "Escape") setEditing(null); }}
              className="rounded-full border border-pine-500 bg-white px-3 py-1 text-[12.5px] font-medium text-navy-900 outline-none"
            />
          ) : (
            <span key={i} className="group inline-flex items-center gap-0.5 rounded-full bg-ink-100 py-1 pl-1.5 pr-1.5 text-[12.5px] font-medium text-navy-900">
              <button title="Move left" onClick={() => move(idx, -1)} className="rounded-full px-1 text-ink-400 hover:bg-white disabled:opacity-20" disabled={idx === 0}><ChevronLeft size={12} /></button>
              <button title="Click to rename" onClick={() => { setEditing(i); setDraft(i); }} className="px-1 hover:underline">{i}</button>
              <button title="Move right" onClick={() => move(idx, 1)} className="rounded-full px-1 text-ink-400 hover:bg-white disabled:opacity-20" disabled={idx === items.length - 1}><ChevronRight size={12} /></button>
              <button title="Remove" onClick={() => remove(i)} className="rounded-full p-0.5 text-ink-500 hover:bg-white hover:text-red-600">
                <X size={13} />
              </button>
            </span>
          ),
        )}
        {items.length === 0 && <span className="text-[12.5px] text-ink-400">Nothing here yet. Add one below.</span>}
      </div>
      <div className="flex max-w-sm gap-2">
        <TextInput value={v} placeholder={`Add ${label.toLowerCase().replace(/s$/, "")}`} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
        <Btn onClick={add}><Plus size={14} /> Add</Btn>
      </div>
    </div>
  );
}

export function SettingsPage() {
  const { settings, updateSettings, classes, updateClass, customers, upsertCustomer, resetData, source } = useData();
  /** When a list item is renamed, update every class that used the old name. */
  const renameIn = (field: "location" | "coach" | "level" | "tag") => (from: string, to: string) =>
    classes.forEach((c) => { if (c[field] === from) updateClass(c.id, { [field]: to }); });
  const renamePlayerLevel = (from: string, to: string) =>
    customers.forEach((c) => {
      if (c.players.some((p) => p.level === from)) upsertCustomer({ ...c, players: c.players.map((p) => (p.level === from ? { ...p, level: to } : p)) });
    });
  const [confirmReset, setConfirmReset] = useState(false);
  const a = settings.about;
  const setAbout = (patch: Partial<typeof a>) => updateSettings({ about: { ...a, ...patch } });
  const n = settings.notifications;
  const bn = settings.banner ?? DEFAULT_BANNER;
  const setBanner = (patch: Partial<typeof bn>) => updateSettings({ banner: { ...bn, ...patch } });

  return (
    <>
      <PageHeader title="Settings" subtitle="Everything saves as you type." />
      <div className="space-y-5">
        <Panel title="Lists used across the app">
          <div className="grid gap-6 md:grid-cols-2">
            <ListEditor label="Locations" items={settings.locations} onChange={(v) => updateSettings({ locations: v })} onRename={renameIn("location")} inUse={(x) => classes.filter((c) => c.location === x).length} />
            <ListEditor label="Instructors" items={settings.instructors} onChange={(v) => updateSettings({ instructors: v })} onRename={renameIn("coach")} inUse={(x) => classes.filter((c) => c.coach === x).length} />
            <ListEditor label="Class levels" items={settings.levels} onChange={(v) => updateSettings({ levels: v })} onRename={renameIn("level")} inUse={(x) => classes.filter((c) => c.level === x).length} />
            <ListEditor label="Player levels" items={settings.playerLevels ?? NTRP} onChange={(v) => updateSettings({ playerLevels: v })} onRename={renamePlayerLevel} />
            <ListEditor label="Drill tags" items={settings.tags} onChange={(v) => updateSettings({ tags: v })} onRename={renameIn("tag")} inUse={(x) => classes.filter((c) => c.tag === x).length} />
          </div>
          <p className="mt-3 text-[12px] text-ink-500">Locations and drill tags appear as filters for players. Click any item to rename it (classes using it update too), use the arrows to reorder, and the x to remove.</p>
        </Panel>

        <Panel title="Home screen offer banner">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Title"><TextInput value={bn.title} onChange={(e) => setBanner({ title: e.target.value })} /></Field>
            <Field label="Text"><TextInput value={bn.text} onChange={(e) => setBanner({ text: e.target.value })} /></Field>
            <Field label="Promo code shown"><TextInput value={bn.code} onChange={(e) => setBanner({ code: e.target.value.toUpperCase() })} /></Field>
          </div>
          <label className="mt-3 flex items-center gap-2 text-[13px] text-navy-900">
            <input type="checkbox" checked={bn.enabled} onChange={(e) => setBanner({ enabled: e.target.checked })} /> Show banner in the player app
          </label>
        </Panel>

        <Panel title="Booking rules">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Default capacity"><TextInput type="number" min="1" value={settings.defaultCapacity} onChange={(e) => updateSettings({ defaultCapacity: Math.max(1, Number(e.target.value) || 1) })} /></Field>
            <Field label="Cancel cutoff (hours)"><TextInput type="number" min="0" value={settings.cancelCutoffHours} onChange={(e) => updateSettings({ cancelCutoffHours: Math.max(0, Number(e.target.value) || 0) })} /></Field>
            <Field label="Timezone" hint="Times show to players in Central time"><TextInput value="America/Chicago (Central)" readOnly disabled /></Field>
            <Field label="Cancellation policy" className="sm:col-span-3"><TextArea value={settings.cancelPolicy} onChange={(e) => updateSettings({ cancelPolicy: e.target.value })} /></Field>
          </div>
        </Panel>

        <Panel title="Player messages">
          <p className="mb-3 text-[12.5px] text-ink-500">Variables you can use: {"{{player}} {{class}} {{date}} {{time}} {{location}} {{resolution}}"}. This prototype shows the text but does not send real messages.</p>
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Booking confirmation"><TextArea value={n.confirmation} onChange={(e) => updateSettings({ notifications: { ...n, confirmation: e.target.value } })} /></Field>
            <Field label="Class cancelled"><TextArea value={n.cancellation} onChange={(e) => updateSettings({ notifications: { ...n, cancellation: e.target.value } })} /></Field>
            <Field label="Day-before reminder"><TextArea value={n.reminder} onChange={(e) => updateSettings({ notifications: { ...n, reminder: e.target.value } })} /></Field>
          </div>
        </Panel>

        <Panel title="About page (shown in the player app)">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Established (year)"><TextInput type="number" value={a.established} onChange={(e) => setAbout({ established: Number(e.target.value) || a.established })} /></Field>
            <Field label="Years coaching"><TextInput type="number" value={a.yearsCoaching} onChange={(e) => setAbout({ yearsCoaching: Number(e.target.value) || 0 })} /></Field>
            <Field label="Award line" hint="Shown as a stat chip"><TextInput value={a.award} onChange={(e) => setAbout({ award: e.target.value })} /></Field>
            <Field label="Coach name"><TextInput value={a.coachName} onChange={(e) => setAbout({ coachName: e.target.value })} /></Field>
            <Field label="Coach title" className="sm:col-span-2"><TextInput value={a.coachTitle} onChange={(e) => setAbout({ coachTitle: e.target.value })} /></Field>
          </div>
          <div className="mt-4 space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-ink-500">Paragraphs</p>
            {a.paragraphs.map((p, i) => (
              <div key={i} className="flex gap-2">
                <TextArea value={p} onChange={(e) => setAbout({ paragraphs: a.paragraphs.map((x, j) => (j === i ? e.target.value : x)) })} />
                <Btn size="sm" variant="ghost" disabled={a.paragraphs.length <= 1} onClick={() => setAbout({ paragraphs: a.paragraphs.filter((_, j) => j !== i) })} aria-label="Remove paragraph"><X size={14} /></Btn>
              </div>
            ))}
            <Btn size="sm" onClick={() => setAbout({ paragraphs: [...a.paragraphs, ""] })}><Plus size={13} /> Add paragraph</Btn>
          </div>
          <div className="mt-5 grid gap-6 md:grid-cols-2">
            <ListEditor label="Courts" items={a.courts} onChange={(v) => setAbout({ courts: v })} />
            <ListEditor label="Leagues" items={a.leagues} onChange={(v) => setAbout({ leagues: v })} />
          </div>
        </Panel>

        <Panel title="Legal pages (shown in the player app)">
          <p className="mb-3 text-[12.5px] text-ink-500">Start a line with "## " to make it a heading. The stores need a privacy policy before the app can go live, so have this checked before launch.</p>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Privacy policy">
              <TextArea rows={14} value={settings.legal?.privacy ?? DEFAULT_PRIVACY} onChange={(e) => updateSettings({ legal: { privacy: e.target.value, terms: settings.legal?.terms ?? DEFAULT_TERMS } })} />
            </Field>
            <Field label="Terms of service">
              <TextArea rows={14} value={settings.legal?.terms ?? DEFAULT_TERMS} onChange={(e) => updateSettings({ legal: { terms: e.target.value, privacy: settings.legal?.privacy ?? DEFAULT_PRIVACY } })} />
            </Field>
          </div>
        </Panel>

        {source === "demo" ? (
          <Panel title="Demo data">
            <p className="mb-3 text-[13px] text-ink-500">Put every class, booking, player, promo code and setting back to the starting demo data.</p>
            <Btn variant="danger" onClick={() => setConfirmReset(true)}>Reset demo data</Btn>
          </Panel>
        ) : classes.length === 0 ? (
          <Panel title="Sample data for testing">
            <p className="mb-3 text-[13px] text-ink-500">Your schedule is empty. For testing, you can load sample classes, families, bookings and promo codes. Only do this before launch, then delete them.</p>
            <Btn onClick={() => setConfirmReset(true)}>Load sample data</Btn>
          </Panel>
        ) : null}
      </div>

      <Modal open={confirmReset} onClose={() => setConfirmReset(false)} title={source === "demo" ? "Reset demo data?" : "Load sample data?"} footer={<><Btn onClick={() => setConfirmReset(false)}>Cancel</Btn><Btn variant="primary" onClick={() => { resetData(); setConfirmReset(false); }}>{source === "demo" ? "Reset" : "Load"}</Btn></>}>
        <p className="text-[13.5px] text-navy-900">{source === "demo" ? "Everything you changed in this browser will be replaced with the original sample data." : "Sample classes, families, bookings and promo codes will be added to your live database. Your settings stay as they are."}</p>
      </Modal>
    </>
  );
}
