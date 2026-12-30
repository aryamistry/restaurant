"use client";

import { AnimatePresence, motion } from "framer-motion";
import { bubbleVariants } from "@/lib/customer/motion";

const TAILS = {
  left: "left-[-5px] bottom-4",
  right: "right-[-5px] bottom-4",
  bottom: "bottom-[-5px] left-1/2 -translate-x-1/2",
} as const;

export function MascotSpeechBubble({
  text,
  tail = "left",
  className = "",
  live = false,
}: {
  text: string;
  tail?: keyof typeof TAILS;
  className?: string;
  /** Announce changes to screen readers (use for status, not chatter) */
  live?: boolean;
}) {
  return (
    <div className={className} aria-live={live ? "polite" : undefined}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.p
          key={text}
          variants={bubbleVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          className="relative inline-block rounded-[18px] bg-[var(--ink)] px-4 py-2.5 text-left text-sm font-semibold leading-snug text-white"
        >
          <span
            aria-hidden
            className={`absolute h-3 w-3 rotate-45 rounded-[3px] bg-[var(--ink)] ${TAILS[tail]}`}
          />
          <span className="relative">{text}</span>
        </motion.p>
      </AnimatePresence>
    </div>
  );
}
