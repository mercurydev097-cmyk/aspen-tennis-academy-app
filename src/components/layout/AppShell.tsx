import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { BatteryFull, Signal, Wifi } from "lucide-react";
import { BottomNav } from "./BottomNav";
import { AnimatePresence, motion } from "framer-motion";
import { Splash, useSplash } from "../Splash";

const TAB_ROUTES = ["/home", "/book", "/family", "/profile"];

/** Side hardware buttons, only drawn when the device frame is visible (sm and up). */
function SideButton({ className }: { className: string }) {
  return <span className={`absolute hidden w-[4px] rounded-sm bg-[#1b2430] sm:block ${className}`} />;
}

export function AppShell({ children }: { children: ReactNode }) {
  const location = useLocation();
  const splash = useSplash();
  const showNav = TAB_ROUTES.includes(location.pathname);

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-ink-200 via-ink-100 to-ink-200 p-0 sm:p-6">
      {/* Device body */}
      <div className="relative w-full sm:w-auto sm:rounded-[62px] sm:bg-[#0b0f14] sm:p-[13px] sm:shadow-[0_40px_80px_-20px_rgba(32,33,80,0.45),0_0_0_2px_#3a4655,0_0_0_5px_#161d27]">
        <SideButton className="-left-[7px] top-[120px] h-8" />
        <SideButton className="-left-[7px] top-[180px] h-14" />
        <SideButton className="-left-[7px] top-[250px] h-14" />
        <SideButton className="-right-[7px] top-[210px] h-24" />

        {/* Screen */}
        <div className="relative isolate flex h-screen w-full max-w-[430px] flex-col overflow-hidden bg-surface sm:h-[min(844px,calc(100vh-4.75rem))] sm:w-[390px] sm:rounded-[49px]">
          {/* Dynamic island */}
          <div className="pointer-events-none absolute left-1/2 top-[11px] z-[80] hidden h-[34px] w-[118px] -translate-x-1/2 items-center justify-end rounded-full bg-black pr-3 sm:flex">
            <span className="h-3 w-3 rounded-full bg-[#10151c] ring-1 ring-[#1d2733]" />
          </div>
          {/* Status bar (blends so it stays readable on light and dark screens) */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-[75] hidden h-[54px] items-center justify-between px-9 pt-1 text-white mix-blend-difference sm:flex">
            <span className="text-[15px] font-semibold tracking-tight">9:41</span>
            <span className="flex items-center gap-1.5">
              <Signal size={15} strokeWidth={2.4} />
              <Wifi size={15} strokeWidth={2.4} />
              <BatteryFull size={20} strokeWidth={2} />
            </span>
          </div>
          {/* Home indicator */}
          <div className="pointer-events-none absolute inset-x-0 bottom-[7px] z-[75] hidden justify-center text-white mix-blend-difference sm:flex">
            <span className="h-[5px] w-[134px] rounded-full bg-current" />
          </div>

          <div className="no-scrollbar flex-1 overflow-y-auto">
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, x: 14, filter: "blur(2px)" }}
                animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.22, ease: "easeOut" }}
                className="min-h-full"
              >
                {children}
              </motion.div>
            </AnimatePresence>
          </div>
          {showNav && <BottomNav />}
          {splash.show && <Splash onDone={splash.close} />}
        </div>
      </div>
    </div>
  );
}
