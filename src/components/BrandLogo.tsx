import { useState } from "react";
import { Mountain } from "lucide-react";
import { cn } from "../lib/utils";

export const LOGO_SRC = `${import.meta.env.BASE_URL}logo.png`;

/** The Aspen Tennis Academy logo from the academy website (public/logo.png), with a simple text fallback. */
export function BrandLogo({ size = 44, dark = false, className }: { size?: number; dark?: boolean; className?: string }) {
  const [ok, setOk] = useState(true);
  if (ok) {
    return (
      <div className={cn("inline-flex items-center rounded-2xl bg-white px-3 py-1.5 shadow-[var(--shadow-card)]", className)}>
        <img src={LOGO_SRC} alt="Aspen Tennis Academy" style={{ height: size }} className="w-auto object-contain" onError={() => setOk(false)} />
      </div>
    );
  }
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div className={cn("flex h-9 w-9 items-center justify-center rounded-xl", dark ? "bg-navy-900 text-white" : "bg-white/10 text-white")}>
        <Mountain size={18} />
      </div>
      <div className={dark ? "text-navy-900" : "text-white"}>
        <p className="text-[15px] font-extrabold leading-none tracking-wide">ASPEN</p>
        <p className={cn("mt-0.5 text-[9px] font-bold tracking-[0.2em]", dark ? "text-ink-500" : "text-white/60")}>TENNIS ACADEMY</p>
      </div>
    </div>
  );
}
