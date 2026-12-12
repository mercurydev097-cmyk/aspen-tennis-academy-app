import { BrandLogo } from "../components/BrandLogo";
import { useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import { CourtPattern } from "../components/layout/CourtPattern";

export function Landing() {
  const navigate = useNavigate();
  return (
    <div className="relative flex min-h-[100dvh] flex-col overflow-hidden bg-navy-900 px-7 pb-14 sm:min-h-[932px] text-white">
      <CourtPattern className="absolute inset-0 h-full w-full opacity-70" />

      {/* Logo and tag, centred */}
      <div className="relative flex flex-1 flex-col items-center justify-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        >
          <BrandLogo size={128} className="rounded-[28px] px-6 py-4" />
        </motion.div>
        <motion.span
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25, duration: 0.5 }}
          className="mt-7 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-center text-[10.5px] font-bold uppercase tracking-wider text-ball"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-ball" />
          Your Court. Your Academy. Your Community.
        </motion.span>
      </div>

      {/* Bottom actions */}
      <div className="relative">
        <button
          onClick={() => {
            let seen = false;
            try { seen = localStorage.getItem("aspen-onboarded") === "1"; } catch { /* ignore */ }
            navigate(seen ? "/signup" : "/welcome");
          }}
          className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-6 py-4 text-[15px] font-semibold text-navy-900 shadow-[0_10px_24px_-8px_rgba(0,0,0,0.5)] transition-all active:scale-[0.98]"
        >
          Continue to Aspen <ArrowRight size={17} />
        </button>
        <p className="mt-4 text-center text-[13px] text-white/60">
          Already have an account?{" "}
          <button onClick={() => navigate("/signin")} className="font-semibold text-pine-500">
            Sign in
          </button>
        </p>
      </div>
    </div>
  );
}
