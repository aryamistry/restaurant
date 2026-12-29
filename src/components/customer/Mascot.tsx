"use client";

import { useState } from "react";
import { motion, useReducedMotion, type TargetAndTransition } from "framer-motion";
import { Sparkles, Utensils } from "lucide-react";
import { getMascotConfig, type MascotState } from "@/lib/mascots";

const STATE_ANIMATIONS: Record<MascotState, TargetAndTransition> = {
  no_order: {
    y: [0, -5, 0],
    transition: { duration: 3, repeat: Infinity, ease: "easeInOut" },
  },
  just_scanned: {
    rotate: [0, -10, 10, -8, 6, 0],
    scale: [1, 1.06, 1],
    transition: { duration: 1.1, ease: "easeInOut" },
  },
  browsing: {
    rotate: [0, 4, -4, 0],
    x: [0, 2, -2, 0],
    transition: { duration: 2.6, repeat: Infinity, ease: "easeInOut" },
  },
  order_placed: {
    y: [0, -12, 0, -6, 0],
    scale: [1, 1.08, 1],
    transition: { duration: 0.9, ease: "easeOut" },
  },
  preparing: {
    scale: [1, 1.04, 1],
    rotate: [0, 2, -2, 0],
    transition: { duration: 1.6, repeat: Infinity, ease: "easeInOut" },
  },
  ready: {
    y: [0, -10, 0],
    rotate: [0, -6, 6, 0],
    scale: [1, 1.1, 1],
    transition: { duration: 0.85, repeat: Infinity, repeatDelay: 0.6, ease: "easeInOut" },
  },
  paid: {
    y: [0, -14, 0, -8, 0],
    rotate: [0, 8, -8, 4, 0],
    scale: [1, 1.12, 1],
    transition: { duration: 1.1, repeat: Infinity, repeatDelay: 0.8, ease: "easeInOut" },
  },
};

export function Mascot({
  tableNumber,
  state,
  size = 64,
  className = "",
}: {
  tableNumber: number;
  state: MascotState;
  size?: number;
  className?: string;
}) {
  const prefersReducedMotion = useReducedMotion();
  const [imgFailed, setImgFailed] = useState(false);
  const config = getMascotConfig(tableNumber);

  return (
    <motion.div
      animate={prefersReducedMotion ? undefined : STATE_ANIMATIONS[state]}
      style={{ width: size, height: size }}
      className={`relative shrink-0 select-none flex items-center justify-center ${className}`}
      aria-label={`Table ${tableNumber} mascot`}
    >
      {!imgFailed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={config.src}
          alt={config.label}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-contain drop-shadow-sm"
        />
      ) : (
        <div
          className={`h-full w-full rounded-2xl border-2 flex flex-col items-center justify-center gap-0.5 ${config.tintClass}`}
        >
          {state === "ready" || state === "paid" ? (
            <Sparkles className="w-6 h-6" />
          ) : (
            <Utensils className="w-6 h-6" />
          )}
          <span className="text-[10px] font-bold tracking-tight">
            M{String(config.number).padStart(2, "0")}
          </span>
        </div>
      )}
    </motion.div>
  );
}
