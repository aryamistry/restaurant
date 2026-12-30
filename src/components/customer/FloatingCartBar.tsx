"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { formatPaise } from "@/lib/format";
import { springPop, tap } from "@/lib/customer/motion";

export interface Flight {
  id: number;
  x: number;
  y: number;
}

export function FloatingCartBar({
  visible,
  count,
  subtotalPaise,
  onOpen,
  flights,
  onLanded,
}: {
  visible: boolean;
  count: number;
  subtotalPaise: number;
  onOpen: () => void;
  flights: Flight[];
  onLanded: (id: number) => void;
}) {
  return (
    <>
      <AnimatePresence>
        {visible && (
          <motion.div
            initial={{ y: 110 }}
            animate={{ y: 0 }}
            exit={{ y: 110 }}
            transition={{ type: "spring", stiffness: 360, damping: 30 }}
            className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(0.75rem+var(--safe-b))]"
          >
            <motion.button
              type="button"
              whileTap={tap}
              onClick={onOpen}
              className="tb-dark-focus pointer-events-auto mx-auto flex h-16 w-full max-w-md cursor-pointer items-center justify-between gap-3 rounded-full bg-[var(--ink)] pl-3 pr-5 text-white shadow-[0_14px_34px_-10px_rgba(21,22,25,0.55)]"
            >
              <span className="flex items-center gap-3">
                <motion.span
                  key={count}
                  initial={{ scale: 0.7 }}
                  animate={{ scale: 1 }}
                  transition={springPop}
                  className="flex h-10 min-w-10 items-center justify-center rounded-full bg-[var(--yellow)] px-2 text-base font-extrabold tabular-nums text-[var(--ink)]"
                >
                  {count}
                </motion.span>
                <span className="text-left leading-tight">
                  <span className="block text-xs font-semibold text-white/70">{count === 1 ? "item" : "items"}</span>
                  <span className="block text-base font-extrabold tabular-nums">{formatPaise(subtotalPaise)}</span>
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[15px] font-bold">
                View cart <ArrowRight className="h-5 w-5" aria-hidden />
              </span>
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

      {flights.map((f) => (
        <motion.span
          key={f.id}
          aria-hidden
          initial={{ x: f.x, y: f.y, scale: 1, opacity: 1 }}
          animate={{
            x: Math.max(32, window.innerWidth / 2 - 190),
            y: window.innerHeight - 52,
            scale: 0.5,
            opacity: [1, 1, 0.2],
          }}
          transition={{ duration: 0.5, x: { duration: 0.5, ease: "easeOut" }, y: { duration: 0.5, ease: "easeIn" } }}
          onAnimationComplete={() => onLanded(f.id)}
          className="pointer-events-none fixed left-0 top-0 z-[45] h-5 w-5 rounded-full border-2 border-[var(--ink)] bg-[var(--yellow)]"
        />
      ))}
    </>
  );
}
