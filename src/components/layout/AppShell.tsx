import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { BatteryFull, Signal, Wifi } from "lucide-react";
import { BottomNav } from "./BottomNav";
import { AnimatePresence, motion } from "framer-motion";
import { Splash, useSplash } from "../Splash";
import { TapBall } from "../TapBall";

// iPhone 14 Pro Max: 430 x 932 pt screen, plus a 13px bezel on each side.
const BEZEL = 13;
const DEVICE_W = 430 + BEZEL * 2;
const DEVICE_H = 932 + BEZEL * 2;

/** Shrinks the whole phone so it always fits the browser window (never grows past 100%). */
function useFitScale() {
  const calc = () => Math.min(1, (window.innerHeight - 40) / DEVICE_H, (window.innerWidth - 40) / DEVICE_W);
  const [scale, setScale] = useState(calc);
  useEffect(() => {
    const on = () => setScale(calc());
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return scale;
}

const TAB_ROUTES = ["/home", "/book", "/family", "/profile"];

/** Side hardware buttons, only drawn when the device frame is visible (sm and up). */
function SideButton({ className }: { className: string }) {
  return <span className={`absolute hidden w-[4px] rounded-sm bg-[#1b2430] sm:block ${className}`} />;
}

export function AppShell({ children }: { children: ReactNode }) {
  const location = useLocation();
  const splash = useSplash();
  const scale = useFitScale();
  const screenRef = useRef<HTMLDivElement>(null);
  const showNav = TAB_ROUTES.includes(location.pathname);

  return (
    <div style={{ "--s": scale } as React.CSSProperties} className="flex min-h-screen items-center justify-center bg-gradient-to-br from-ink-200 via-ink-100 to-ink-200 p-0">
      {/* Scaled slot so the page layout matches the shrunken phone */}
      <div className="w-full sm:[height:calc(958px*var(--s))] sm:[width:calc(456px*var(--s))]">
      {/* Device body: iPhone 14 Pro Max */}
      <div className="relative h-full w-full sm:h-[958px] sm:w-[456px] sm:origin-top-left sm:[transform:scale(var(--s))] sm:rounded-[68px] sm:bg-[#0b0f14] sm:p-[13px] sm:shadow-[0_40px_80px_-20px_rgba(32,33,80,0.45),0_0_0_2px_#3a4655,0_0_0_5px_#161d27]">
        <SideButton className="-left-[7px] top-[150px] h-9" />
        <SideButton className="-left-[7px] top-[215px] h-16" />
        <SideButton className="-left-[7px] top-[295px] h-16" />
        <SideButton className="-right-[7px] top-[250px] h-28" />

        {/* Screen */}
        <div ref={screenRef} className="relative isolate flex h-screen w-full max-w-[430px] flex-col overflow-hidden bg-surface sm:h-[932px] sm:w-[430px] sm:rounded-[55px]">
          {/* Dynamic island */}
          <div className="pointer-events-none absolute left-1/2 top-[12px] z-[80] hidden h-[37px] w-[126px] -translate-x-1/2 items-center justify-end rounded-full bg-black pr-3 sm:flex">
            <span className="h-3 w-3 rounded-full bg-[#10151c] ring-1 ring-[#1d2733]" />
          </div>
          {/* Status bar (blends so it stays readable on light and dark screens) */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-[75] hidden h-[59px] items-center justify-between px-10 pt-1.5 text-white mix-blend-difference sm:flex">
            <span className="text-[15px] font-semibold tracking-tight">9:41</span>
            <span className="flex items-center gap-1.5">
              <Signal size={15} strokeWidth={2.4} />
              <Wifi size={15} strokeWidth={2.4} />
              <BatteryFull size={20} strokeWidth={2} />
            </span>
          </div>
          {/* Home indicator */}
          <div className="pointer-events-none absolute inset-x-0 bottom-[7px] z-[75] hidden justify-center text-white mix-blend-difference sm:flex">
            <span className="h-[5px] w-[140px] rounded-full bg-current" />
          </div>

          <div className="no-scrollbar flex-1 overflow-y-auto">
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, x: 14, filter: "blur(2px)" }}
                animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.22, ease: "easeOut" }}
                className="grid min-h-full grid-cols-[minmax(0,1fr)]"
              >
                {children}
              </motion.div>
            </AnimatePresence>
          </div>
          {showNav && <BottomNav />}
          {splash.show && <Splash onDone={splash.close} />}
          {!splash.show && <TapBall areaRef={screenRef} />}
        </div>
      </div>
      </div>
    </div>
  );
}
