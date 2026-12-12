import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, ChevronRight, Trash2 } from "lucide-react";
import { useAppState } from "../context/AppState";
import { useData } from "../data/store";
import { Card } from "../components/ui/Card";
import { ScreenHeader } from "../components/layout/ScreenHeader";
import { cn } from "../lib/utils";

const languages = ["English", "Spanish", "French"];

export function AppPreferences() {
  const [language, setLanguage] = useState("English");
  const [showLangPicker, setShowLangPicker] = useState(false);
  const navigate = useNavigate();
  const { upcoming, getSession, recordFor } = useAppState();
  const { today } = useData();
  const [deleting, setDeleting] = useState(false);
  const [typed, setTyped] = useState("");
  const [deleted, setDeleted] = useState(false);
  const active = upcoming.filter((u) => {
    const s = getSession(u.sessionId);
    const r = recordFor(u.sessionId, u.memberId);
    return s && (!s.date || s.date >= today) && (!r || r.status === "confirmed");
  }).length;

  if (deleted) {
    return (
      <div className="flex min-h-full flex-col items-center justify-center px-8 text-center">
        <Trash2 size={40} className="text-ink-400" />
        <h1 className="mt-4 text-[22px] font-extrabold text-navy-900">Account deleted</h1>
        <p className="mt-2 text-[13.5px] leading-relaxed text-ink-500">
          Your account and family profiles have been removed. We will email a confirmation. Payment records we must keep by law are stored without your personal details.
        </p>
        <button
          onClick={() => {
            try { localStorage.removeItem("aspen-onboarded"); } catch { /* ignore */ }
            navigate("/", { replace: true });
          }}
          className="mt-8 w-full rounded-2xl bg-navy-900 py-4 text-[15px] font-semibold text-white"
        >
          Done
        </button>
      </div>
    );
  }

  return (
    <div className="px-6 pb-8 pt-10">
      <ScreenHeader title="App Preferences" subtitle="Language, legal and your account." />

      <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-ink-500">General</p>
      <Card className="mb-6 p-1">
        <button
          onClick={() => setShowLangPicker((s) => !s)}
          className="flex w-full items-center gap-3 p-3.5"
        >
          <div className="flex-1 text-left">
            <p className="text-[14px] font-semibold text-navy-900">Language</p>
            <p className="text-[12px] text-ink-500">{language}</p>
          </div>
          <ChevronRight
            size={16}
            className={cn("text-ink-300 transition-transform", showLangPicker && "rotate-90")}
          />
        </button>
        {showLangPicker && (
          <div className="border-t border-ink-100 p-1">
            {languages.map((lang) => (
              <button
                key={lang}
                onClick={() => {
                  setLanguage(lang);
                  setShowLangPicker(false);
                }}
                className={cn(
                  "block w-full rounded-lg px-3 py-2.5 text-left text-[13px]",
                  lang === language ? "bg-ink-100 font-semibold text-navy-900" : "text-ink-500"
                )}
              >
                {lang}
              </button>
            ))}
          </div>
        )}
      </Card>

      <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-ink-500">Legal</p>
      <Card className="mb-6 divide-y divide-ink-100 px-1">
        <button onClick={() => navigate("/legal/privacy")} className="flex w-full items-center justify-between p-3.5 text-[14px] font-semibold text-navy-900">
          Privacy Policy <ChevronRight size={16} className="text-ink-300" />
        </button>
        <button onClick={() => navigate("/legal/terms")} className="flex w-full items-center justify-between p-3.5 text-[14px] font-semibold text-navy-900">
          Terms of Service <ChevronRight size={16} className="text-ink-300" />
        </button>
      </Card>

      {!deleting ? (
        <button onClick={() => setDeleting(true)} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-red-200 py-4 text-[14px] font-semibold text-red-600">
          <Trash2 size={15} /> Delete Account
        </button>
      ) : (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4">
          <p className="flex items-center gap-2 text-[14px] font-bold text-red-700"><AlertTriangle size={16} /> Delete your account?</p>
          <p className="mt-2 text-[12.5px] leading-relaxed text-red-700">
            This permanently removes your login, your family profiles, saved cards and reward points. It cannot be undone.
          </p>
          {active > 0 && (
            <p className="mt-2 text-[12.5px] leading-relaxed text-red-700">
              You have <b>{active} upcoming booking{active === 1 ? "" : "s"}</b>. Deleting your account does not cancel or refund them automatically. To get money back, request a cancellation from each pass first.
            </p>
          )}
          <p className="mt-3 text-[12px] font-semibold text-red-700">Type DELETE to confirm</p>
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-red-200 bg-white px-3.5 py-2.5 text-[14px] text-navy-900 outline-none"
            placeholder="DELETE"
          />
          <div className="mt-3 flex gap-2">
            <button onClick={() => { setDeleting(false); setTyped(""); }} className="flex-1 rounded-xl bg-white py-3 text-[13px] font-semibold text-navy-900">Keep account</button>
            <button
              disabled={typed.trim().toUpperCase() !== "DELETE"}
              onClick={() => setDeleted(true)}
              className="flex-1 rounded-xl bg-red-600 py-3 text-[13px] font-semibold text-white disabled:opacity-40"
            >
              Delete forever
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
