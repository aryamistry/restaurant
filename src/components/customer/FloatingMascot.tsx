"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Heart, Minus, Route, Sparkles, Wand2 } from "lucide-react";
import type { MascotConfig } from "@/lib/mascots";
import { bubbleVariants, springMascot } from "@/lib/customer/motion";
import { Mascot } from "./Mascot";
import type { Reaction } from "./hooks";

/** Peeks from the right edge and leans in only when it has something to say. */
export function FloatingMascot({
  mascot,
  tableNumber,
  visible,
  raised,
  reaction,
  onRecommend,
  onSurprise,
  onFavourites,
  onTrack,
  onMinimise,
}: {
  mascot: MascotConfig;
  tableNumber: number;
  visible: boolean;
  /** Sits higher while the cart bar is showing */
  raised: boolean;
  reaction: Reaction | null;
  onRecommend: () => void;
  onSurprise: () => void;
  onFavourites: () => void;
  onTrack?: () => void;
  onMinimise: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const showMenu = menuOpen && visible;

  useEffect(() => {
    if (!visible) setMenuOpen(false);
  }, [visible]);

  useEffect(() => {
    if (!showMenu) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMenuOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [showMenu]);

  const actions = [
    { label: "Recommend something", icon: Sparkles, run: onRecommend },
    { label: "Surprise me", icon: Wand2, run: onSurprise },
    { label: "View favourites", icon: Heart, run: onFavourites },
    ...(onTrack ? [{ label: "Track my order", icon: Route, run: onTrack }] : []),
    { label: "Minimise", icon: Minus, run: onMinimise },
  ];
  const leaning = showMenu || reaction !== null;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          ref={root}
          initial={{ x: 110 }}
          animate={{ x: 0, y: raised ? -76 : 0 }}
          exit={{ x: 110 }}
          transition={springMascot}
          className="pointer-events-none fixed bottom-[calc(1rem+var(--safe-b))] right-0 z-[35] flex flex-col items-end md:right-4"
        >
          <AnimatePresence>
            {showMenu ? (
              <motion.div
                key="menu"
                variants={bubbleVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                style={{ transformOrigin: "100% 100%" }}
                className="pointer-events-auto mb-2 mr-3 w-[232px] rounded-[26px] bg-white p-2 shadow-[0_16px_44px_-12px_rgba(21,22,25,0.35)]"
              >
                <p className="px-3 pb-1.5 pt-2 text-base font-extrabold tracking-tight">How can I help?</p>
                {actions.map(({ label, icon: Icon, run }) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      run();
                    }}
                    className="flex h-11 w-full cursor-pointer items-center gap-3 rounded-full px-3 text-left text-sm font-bold hover:bg-[var(--m-soft)]"
                  >
                    <Icon className="h-4 w-4 text-[var(--m-deep)]" aria-hidden /> {label}
                  </button>
                ))}
              </motion.div>
            ) : (
              reaction && (
                <motion.p
                  key={reaction.id}
                  variants={bubbleVariants}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  style={{ transformOrigin: "100% 100%" }}
                  className="mb-1 mr-4 max-w-[210px] rounded-[18px] bg-[var(--ink)] px-4 py-2.5 text-sm font-semibold leading-snug text-white"
                >
                  {reaction.text}
                </motion.p>
              )
            )}
          </AnimatePresence>
          <motion.button
            ref={trigger}
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={showMenu}
            aria-label={`${mascot.name}, how can I help?`}
            animate={{ x: leaning ? -10 : 24, rotate: leaning ? 0 : -8 }}
            transition={springMascot}
            className="pointer-events-auto w-[76px] cursor-pointer rounded-full md:w-[96px]"
          >
            <Mascot tableNumber={tableNumber} state={reaction?.state ?? "browsing"} decorative className="w-full" />
          </motion.button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
