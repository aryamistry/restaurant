"use client";

import { AnimatePresence, motion } from "framer-motion";
import type { MascotConfig } from "@/lib/mascots";
import { firstLine } from "@/lib/customer/dialogue";
import { springMascot } from "@/lib/customer/motion";
import { Mascot } from "./Mascot";
import { MascotEffects } from "./MascotEffects";
import { MascotSpeechBubble } from "./MascotSpeechBubble";
import { Marker } from "./Doodles";
import { useDialog } from "./Sheet";

export interface PlacedOrder {
  kotNo: number;
  held: boolean;
  lines: { name: string; quantity: number }[];
}

/** Shown only after the server has confirmed the order. */
export function OrderSuccess({
  placed,
  ...props
}: {
  placed: PlacedOrder | null;
  mascot: MascotConfig;
  tableNumber: number;
  canBrowse: boolean;
  onTrack: () => void;
  onBrowse: () => void;
}) {
  return <AnimatePresence>{placed && <SuccessBody key={placed.kotNo} placed={placed} {...props} />}</AnimatePresence>;
}

function SuccessBody({
  placed,
  mascot,
  tableNumber,
  canBrowse,
  onTrack,
  onBrowse,
}: {
  placed: PlacedOrder;
  mascot: MascotConfig;
  tableNumber: number;
  canBrowse: boolean;
  onTrack: () => void;
  onBrowse: () => void;
}) {
  const ref = useDialog<HTMLDivElement>(true, onTrack);
  return (
    <motion.div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-labelledby="placed-title"
      tabIndex={-1}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22 }}
      className="fixed inset-0 z-[60] overflow-y-auto overflow-x-hidden outline-none"
      style={{ background: "linear-gradient(180deg, var(--m-soft), var(--m-mid))" }}
    >
      <div className="mx-auto flex min-h-full max-w-md flex-col items-center justify-center px-5 py-8 pb-[calc(2rem+var(--safe-b))] text-center">
        <MascotSpeechBubble text={firstLine(mascot.number, "order_placed")} tail="bottom" className="mb-3" />
        <motion.div
          initial={{ y: 90, scale: 0.7 }}
          animate={{ y: 0, scale: 1 }}
          transition={springMascot}
          className="relative w-[min(56vw,30dvh,230px)]"
        >
          <Mascot tableNumber={tableNumber} state="order_placed" className="w-full" />
          <MascotEffects effect={mascot.effect} burst={placed.kotNo} count={20} spread={190} />
          <svg viewBox="0 0 64 64" aria-hidden className="absolute -right-2 bottom-1 h-16 w-16">
            <motion.circle cx="32" cy="32" r="28" fill="var(--yellow)" stroke="var(--ink)" strokeWidth="4" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...springMascot, delay: 0.3 }} />
            <motion.path d="m19 33 9 9 17-19" fill="none" stroke="var(--ink)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.5, duration: 0.35 }} />
          </svg>
        </motion.div>

        <h2 id="placed-title" className="tb-display mt-6 text-[2.6rem]">
          Order <Marker delay={0.4}>placed!</Marker>
        </h2>
        <p className="mt-3 max-w-[34ch] text-[15px] leading-relaxed text-[#3A3B40]">
          {placed.held
            ? "Staff will confirm your table first, then it goes straight to the kitchen."
            : "Your order has gone straight to the kitchen."}
        </p>

        <div className="mt-5 w-full rounded-[26px] bg-white p-5 text-left">
          <div className="flex justify-between text-sm font-bold text-[var(--muted)]">
            <span>Table {String(tableNumber).padStart(2, "0")}</span>
            <span>Order ticket {placed.kotNo}</span>
          </div>
          <ul className="mt-3 space-y-1.5 text-[15px] font-bold">
            {placed.lines.slice(0, 5).map((l) => (
              <li key={l.name} className="flex gap-3">
                <span className="w-7 tabular-nums text-[var(--m-deep)]">{l.quantity}×</span>
                {l.name}
              </li>
            ))}
            {placed.lines.length > 5 && <li className="text-sm text-[var(--muted)]">and {placed.lines.length - 5} more</li>}
          </ul>
        </div>

        <button type="button" onClick={onTrack} className="tb-btn tb-btn-dark mt-5 min-h-[56px] w-full text-base">
          Track my order
        </button>
        {canBrowse && (
          <button type="button" onClick={onBrowse} className="tb-btn mt-1.5 w-full">
            Continue browsing
          </button>
        )}
      </div>
    </motion.div>
  );
}
