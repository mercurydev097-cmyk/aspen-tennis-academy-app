import { useParams } from "react-router-dom";
import { ScreenHeader } from "../components/layout/ScreenHeader";
import { useData } from "../data/store";
import { DEFAULT_PRIVACY, DEFAULT_TERMS } from "../data/legal";

export function Legal() {
  const { doc } = useParams();
  const { settings } = useData();
  const privacy = doc === "privacy";
  const text = privacy ? settings.legal?.privacy ?? DEFAULT_PRIVACY : settings.legal?.terms ?? DEFAULT_TERMS;
  const blocks = text.split("\n").map((l) => l.trim()).filter(Boolean);
  return (
    <div className="px-6 pb-10 pt-10">
      <ScreenHeader title={privacy ? "Privacy Policy" : "Terms of Service"} />
      <div className="space-y-2.5">
        {blocks.map((l, i) =>
          l.startsWith("## ") ? (
            <h2 key={i} className="pt-3 text-[15px] font-bold text-navy-900">{l.slice(3)}</h2>
          ) : (
            <p key={i} className={i === 0 ? "text-[12px] font-semibold text-pine-600" : "text-[13.5px] leading-relaxed text-ink-500"}>{l}</p>
          ),
        )}
      </div>
    </div>
  );
}
