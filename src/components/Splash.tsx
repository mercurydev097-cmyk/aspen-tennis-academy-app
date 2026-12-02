import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { LOGO_SRC } from "./BrandLogo";

const SEEN_KEY = "aspen-splash-seen";
const KIDS_SRC = `${import.meta.env.BASE_URL}splash-kids.jpg`;

export function useSplash() {
  const [show, setShow] = useState(() => {
    try {
      return sessionStorage.getItem(SEEN_KEY) !== "1";
    } catch {
      return true;
    }
  });
  const close = () => {
    try {
      sessionStorage.setItem(SEEN_KEY, "1");
    } catch {
      /* ignore */
    }
    setShow(false);
  };
  return { show, close };
}

// Timeline in seconds
const LOGO_AT = 1.0; // logo starts forming on top of the photo
const PHOTO_FADE_AT = 3.0; // photo starts fading out
const PHOTO_FADE_DUR = 1.0;
const END_AT = PHOTO_FADE_AT + PHOTO_FADE_DUR + 2.0; // logo stays 2s after the photo is gone

/** Logo that "forms": mountains and racket rise into place, then the wordmark writes in. */
function FormingLogo({ onMissing }: { onMissing: () => void }) {
  // The logo image is split in two stacked copies: top art and bottom wordmark.
  const SPLIT = 62; // percent of height where the art ends and the wordmark begins
  const common = "absolute inset-0 h-full w-full object-contain";
  return (
    <div className="relative aspect-[843/708] w-full">
      <motion.img
        src={LOGO_SRC}
        alt=""
        draggable={false}
        onError={onMissing}
        className={common}
        initial={{ clipPath: `inset(100% 0% ${100 - SPLIT}% 0%)`, filter: "blur(14px)", scale: 0.86, opacity: 0 }}
        animate={{ clipPath: `inset(0% 0% ${100 - SPLIT}% 0%)`, filter: "blur(0px)", scale: 1, opacity: 1 }}
        transition={{ delay: LOGO_AT, duration: 1.5, ease: [0.22, 1, 0.36, 1] }}
      />
      <motion.img
        src={LOGO_SRC}
        alt="Aspen Tennis Academy"
        draggable={false}
        className={common}
        initial={{ clipPath: `inset(${SPLIT}% 100% 0% 0%)`, filter: "blur(6px)", opacity: 0 }}
        animate={{ clipPath: `inset(${SPLIT}% 0% 0% 0%)`, filter: "blur(0px)", opacity: 1 }}
        transition={{ delay: LOGO_AT + 1.2, duration: 1.1, ease: "easeOut" }}
      />
    </div>
  );
}

export function Splash({ onDone }: { onDone: () => void }) {
  const [exiting, setExiting] = useState(false);
  const [photoOk, setPhotoOk] = useState(true);
  const [logoOk, setLogoOk] = useState(true);
  const finish = () => setExiting(true);

  useEffect(() => {
    const t = window.setTimeout(finish, END_AT * 1000);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <AnimatePresence onExitComplete={onDone}>
      {!exiting && (
        <motion.div
          key="splash"
          className="absolute inset-0 z-[60] overflow-hidden bg-white"
          exit={{ opacity: 0 }}
          transition={{ duration: 0.6, ease: "easeInOut" }}
        >
          {/* Children photo: slow zoom, then fades away to reveal the logo */}
          <motion.div
            className="absolute inset-0 bg-navy-900"
            initial={{ opacity: 1 }}
            animate={{ opacity: 0 }}
            transition={{ delay: PHOTO_FADE_AT, duration: PHOTO_FADE_DUR, ease: "easeInOut" }}
          >
            {photoOk && (
              <motion.img
                src={KIDS_SRC}
                alt=""
                draggable={false}
                onError={() => setPhotoOk(false)}
                className="absolute inset-0 h-full w-full object-cover"
                initial={{ scale: 1.02, opacity: 0, objectPosition: "18% 50%" }}
                animate={{ scale: 1.2, opacity: 1, objectPosition: "72% 50%" }}
                transition={{ scale: { duration: PHOTO_FADE_AT + PHOTO_FADE_DUR, ease: "linear" }, objectPosition: { duration: PHOTO_FADE_AT + PHOTO_FADE_DUR, ease: "easeInOut" }, opacity: { duration: 0.8 } }}
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-navy-900/55 via-transparent to-navy-900/25" />
          </motion.div>

          {/* Logo forms on top of the photo, on a soft white card that melts into the white background */}
          <div className="absolute inset-0 flex flex-col items-center justify-center px-8">
            <motion.div
              initial={{ opacity: 0, scale: 0.94, boxShadow: "0 24px 60px -12px rgba(20,21,58,0.55)" }}
              animate={{ opacity: 1, scale: 1, boxShadow: "0 0px 0px 0px rgba(20,21,58,0)" }}
              transition={{
                opacity: { delay: LOGO_AT - 0.3, duration: 0.8 },
                scale: { delay: LOGO_AT - 0.3, duration: 0.8 },
                boxShadow: { delay: PHOTO_FADE_AT, duration: PHOTO_FADE_DUR },
              }}
              className="w-full max-w-[320px] rounded-[28px] bg-white/95 px-7 py-6"
            >
            {logoOk ? (
              <FormingLogo onMissing={() => setLogoOk(false)} />
            ) : (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: LOGO_AT, duration: 1.2 }}
                className="text-center text-navy-900"
              >
                <p className="text-[34px] font-extrabold tracking-[0.2em]">ASPEN</p>
                <p className="mt-1 text-[11px] font-bold tracking-[0.35em]">TENNIS ACADEMY</p>
              </motion.div>
            )}
            </motion.div>
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ delay: LOGO_AT + 2.4, duration: 0.8, ease: "easeOut" }}
              className="mt-6 h-[3px] w-20 origin-center rounded-full bg-ball"
            />
          </div>

          <button
            onClick={finish}
            className="absolute right-5 top-14 z-10 rounded-full bg-navy-900/80 px-3.5 py-1.5 text-[12px] font-semibold text-white backdrop-blur"
          >
            Skip
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
