"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { MascotEffect } from "@/lib/mascots";

const SHAPES: Record<MascotEffect, string> = {
  sparkle: "M12 0c1.2 7 4.8 10.800 12 12-7.200 1.200-10.800 5-12 12-1.200-7-4.800-10.800-12-12C7.200 10.800 10.800 7 12 0z",
  crown: "M2 20 1 6l6.500 5L12 2l4.500 9L23 6l-1 14z",
  heart: "M12 22C5 16.500 1 12.600 1 7.800 1 4.300 3.700 2 6.700 2 8.900 2 11 3.200 12 5.200 13 3.200 15.100 2 17.300 2 20.300 2 23 4.300 23 7.800c0 4.800-4 8.700-11 14.200z",
  impact: "M9.500 1h5l-1 22h-3z",
  pixel: "M3 3h18v18H3z",
};

/** Deterministic spread so renders stay pure. */
function particle(i: number, count: number, spread: number) {
  const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.35;
  const reach = spread * (0.62 + ((i * 37) % 10) / 24);
  return { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach - spread * 0.25 };
}

/** One short burst per `burst` value. Renders nothing at 0. */
export function MascotEffects({
  effect,
  burst,
  count = 10,
  spread = 110,
}: {
  effect: MascotEffect;
  burst: number;
  count?: number;
  spread?: number;
}) {
  const reduced = useReducedMotion();
  if (reduced || burst === 0) return null;
  const colours = ["var(--m-accent)", "var(--yellow)", "var(--ink)"];

  return (
    <div key={burst} aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 z-10">
      {Array.from({ length: count }, (_, i) => {
        const p = particle(i, count, spread);
        const angle = (Math.atan2(p.y, p.x) * 180) / Math.PI + 90;
        const size = 10 + ((i * 7) % 4) * 4;
        return (
          <motion.svg
            key={i}
            viewBox="0 0 24 24"
            width={size}
            height={size}
            className="absolute"
            initial={{ x: 0, y: 0, opacity: 0, scale: 0.3, rotate: effect === "impact" ? angle : 0 }}
            animate={{
              x: p.x,
              y: effect === "heart" ? p.y - 40 : p.y,
              opacity: [0, 1, 1, 0],
              scale: [0.3, 1.1, 1, 0.6],
              rotate: effect === "impact" ? angle : effect === "pixel" ? 90 : (i % 2 ? 1 : -1) * 24,
            }}
            transition={{ duration: 1 + (i % 3) * 0.15, ease: "easeOut" }}
          >
            <path d={SHAPES[effect]} fill={colours[i % colours.length]} />
          </motion.svg>
        );
      })}
    </div>
  );
}
