"use client";

import { useState } from "react";
import { motion, useReducedMotion, type TargetAndTransition } from "framer-motion";
import { getMascotConfig, type MascotConfig, type MascotState } from "@/lib/mascots";

function getAnimation(state: MascotState, m: MascotConfig): TargetAndTransition {
  const { idle } = m;
  switch (state) {
    case "excited":
    case "added_to_cart":
    case "order_placed":
      return {
        y: [0, -16, 0, -7, 0],
        x: 0,
        rotate: [0, -4, 4, 0, 0],
        scale: 1,
        transition: { duration: 0.8, ease: "easeOut" },
      };
    case "ready":
    case "paid":
      return {
        y: [0, -14, 0, -8, 0],
        x: 0,
        rotate: [0, 5, -5, 3, 0],
        scale: 1,
        transition: { duration: 1.1, repeat: 2, repeatDelay: 0.7, ease: "easeInOut" },
      };
    case "thinking":
    case "recommending":
      return {
        y: 0,
        x: 0,
        rotate: [0, -5, -5, 4, 0],
        scale: 1,
        transition: { duration: 1.6, ease: "easeInOut" },
      };
    case "preparing":
      return {
        y: [0, -4, 0],
        x: 0,
        rotate: [0, 1.5, -1.5, 0],
        scale: 1,
        transition: { duration: 1.8, repeat: Infinity, ease: "easeInOut" },
      };
    case "error":
      return {
        y: 0,
        x: [0, -6, 6, -4, 0],
        rotate: 0,
        scale: 1,
        transition: { duration: 0.45 },
      };
    default:
      return {
        y: [0, -idle.y, 0],
        x: [0, idle.x, 0, -idle.x, 0],
        rotate: [0, idle.rotate, 0, -idle.rotate, 0],
        scale: 1,
        transition: { duration: idle.duration, repeat: Infinity, ease: "easeInOut" },
      };
  }
}

/** Animates the supplied still image; it never alters the artwork itself. */
export function Mascot({
  tableNumber,
  state,
  className = "",
  decorative = false,
  shadow = true,
}: {
  tableNumber: number;
  state: MascotState;
  /** Set the size here, e.g. "w-40". The box is square. */
  className?: string;
  decorative?: boolean;
  shadow?: boolean;
}) {
  const reduced = useReducedMotion();
  const [inView, setInView] = useState(true);
  const [failed, setFailed] = useState(false);
  const mascot = getMascotConfig(tableNumber);
  const animate = reduced || !inView ? { y: 0, x: 0, rotate: 0 } : getAnimation(state, mascot);

  return (
    <motion.div
      className={`relative aspect-square shrink-0 select-none ${className}`}
      onViewportEnter={() => setInView(true)}
      onViewportLeave={() => setInView(false)}
    >
      {shadow && (
        <span
          aria-hidden
          className="absolute bottom-[1%] left-[16%] right-[16%] h-[7%] rounded-[50%] bg-[#151619]/20 blur-[5px]"
        />
      )}
      <motion.div animate={animate} className="relative h-full w-full origin-bottom">
        {failed ? (
          <div
            role={decorative ? undefined : "img"}
            aria-label={decorative ? undefined : mascot.label}
            className="flex h-full w-full items-center justify-center rounded-full bg-[var(--m-mid)] text-[var(--m-deep)] font-extrabold"
          >
            {mascot.name.charAt(0)}
          </div>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={mascot.src}
            alt={decorative ? "" : mascot.label}
            width={800}
            height={800}
            draggable={false}
            decoding="async"
            onError={() => setFailed(true)}
            className="h-full w-full object-contain"
          />
        )}
      </motion.div>
    </motion.div>
  );
}

/** Round face crop used in small places. */
export function MascotAvatar({ mascot, className = "h-9 w-9" }: { mascot: MascotConfig; className?: string }) {
  return (
    <span
      aria-hidden
      className={`inline-block shrink-0 rounded-full bg-[var(--m-mid)] ${className}`}
      style={{
        backgroundImage: `url(${mascot.src})`,
        backgroundSize: "200%",
        backgroundPosition: mascot.facePosition,
        backgroundRepeat: "no-repeat",
      }}
    />
  );
}
