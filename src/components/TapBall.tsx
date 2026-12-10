import { useEffect, useRef, useState, type RefObject } from "react";
import { motion } from "framer-motion";

type Shot = { id: number; x: number; y: number; floor: number; dir: 1 | -1; w: number };

/** A tennis ball drawn in SVG: logo green felt with the white seam. */
function Ball({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" style={{ display: "block" }}>
      <defs>
        <radialGradient id="tb-felt" cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#e4f77a" />
          <stop offset="55%" stopColor="#b9e021" />
          <stop offset="100%" stopColor="#7bbb0e" />
        </radialGradient>
      </defs>
      <circle cx="20" cy="20" r="19" fill="url(#tb-felt)" />
      <path d="M6 7 C16 14 16 26 6 33" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M34 7 C24 14 24 26 34 33" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Every tap on the screen fires a tennis ball at the finger. The ball flies in
 * from the player's side, smacks the spot, squashes, then drops to the floor,
 * bounces and rolls off the edge of the phone.
 */
export function TapBall({ areaRef }: { areaRef: RefObject<HTMLDivElement | null> }) {
  const [shots, setShots] = useState<Shot[]>([]);
  const next = useRef(0);

  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    const onDown = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      // The phone can be scaled down to fit the window, so convert to unscaled pixels.
      const k = el.offsetWidth / r.width || 1;
      const x = (e.clientX - r.left) * k;
      const y = (e.clientY - r.top) * k;
      const w = el.offsetWidth;
      const floor = el.offsetHeight - 70;
      const dir: 1 | -1 = x < w / 2 ? 1 : -1;
      const id = next.current++;
      setShots((s) => [...s.slice(-5), { id, x, y, floor, dir, w }]);
      try { navigator.vibrate?.(8); } catch { /* ignore */ }
      window.setTimeout(() => setShots((s) => s.filter((b) => b.id !== id)), 1600);
    };
    el.addEventListener("pointerdown", onDown);
    return () => el.removeEventListener("pointerdown", onDown);
  }, [areaRef]);

  return (
    <div className="pointer-events-none absolute inset-0 z-[90] overflow-hidden">
      {shots.map((b) => {
        const S = 30;
        const fy = Math.max(b.floor, b.y + 40);
        const out = b.dir === 1 ? b.w + 60 : -60;
        const bounceX = b.x + b.dir * 50;
        return (
          <div key={b.id}>
            {/* Impact ring */}
            <motion.span
              className="absolute rounded-full border-2 border-ball"
              style={{ left: b.x - 22, top: b.y - 22, width: 44, height: 44 }}
              initial={{ scale: 0.3, opacity: 0 }}
              animate={{ scale: [0.3, 0.3, 1.5], opacity: [0, 0.9, 0] }}
              transition={{ duration: 0.5, times: [0, 0.28, 1], ease: "easeOut" }}
            />
            {/* Ball path */}
            <motion.div
              className="absolute"
              style={{ left: -S / 2, top: -S / 2 }}
              initial={{ x: b.x - b.dir * 40, y: b.y + 160, scale: 2.6, opacity: 0 }}
              animate={{
                x: [b.x - b.dir * 40, b.x, b.x, bounceX, bounceX + b.dir * 45, bounceX + b.dir * 85, out],
                y: [b.y + 160, b.y, b.y, fy, fy - 70, fy, fy],
                scale: [2.6, 1, 1, 0.95, 0.9, 0.9, 0.9],
                opacity: [0, 1, 1, 1, 1, 1, 1],
                rotate: [0, 0, 0, b.dir * 220, b.dir * 360, b.dir * 470, b.dir * 900],
              }}
              transition={{
                duration: 1.35,
                times: [0, 0.12, 0.17, 0.42, 0.56, 0.68, 1],
                ease: ["easeIn", "linear", "easeIn", "easeOut", "easeIn", "linear"],
              }}
            >
              {/* Squash on contact */}
              <motion.div
                animate={{ scaleX: [1, 1, 1.35, 1, 1, 1.18, 1], scaleY: [1, 1, 0.65, 1, 1, 0.82, 1] }}
                transition={{ duration: 1.35, times: [0, 0.11, 0.145, 0.2, 0.41, 0.43, 0.47] }}
                style={{ filter: "drop-shadow(0 6px 6px rgba(0,0,0,0.28))" }}
              >
                <Ball size={S} />
              </motion.div>
            </motion.div>
          </div>
        );
      })}
    </div>
  );
}
