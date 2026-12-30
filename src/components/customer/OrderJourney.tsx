"use client";

import { useId } from "react";
import { motion } from "framer-motion";
import { Check, ChefHat, ConciergeBell, CookingPot, Receipt, Utensils } from "lucide-react";
import type { KotStatus } from "@/types/database";
import type { MascotConfig, MascotState } from "@/lib/mascots";
import { firstLine, type DialogueEvent } from "@/lib/customer/dialogue";
import { Mascot } from "./Mascot";
import { MascotSpeechBubble } from "./MascotSpeechBubble";
import { useMediaQuery } from "./hooks";

const STAGES = [
  { title: "Order received", note: "Your ticket is with the restaurant.", icon: Receipt },
  { title: "Kitchen accepted", note: "The kitchen has said yes.", icon: ChefHat },
  { title: "Preparing your food", note: "Your dishes are being made.", icon: CookingPot },
  { title: "Ready to serve", note: "Plated and heading your way.", icon: ConciergeBell },
  { title: "Served", note: "On your table. Enjoy!", icon: Utensils },
] as const;

const STAGE_INDEX: Record<Exclude<KotStatus, "cancelled">, number> = {
  held: 0,
  new: 0,
  accepted: 1,
  preparing: 2,
  ready: 3,
  served: 4,
};

const MASCOT_STATE: Record<Exclude<KotStatus, "cancelled">, MascotState> = {
  held: "order_placed",
  new: "order_placed",
  accepted: "accepted",
  preparing: "preparing",
  ready: "ready",
  served: "served",
};

/**
 * The winding road for ONE order ticket. Position comes only from the ticket's
 * real status, so nothing moves until the kitchen changes something.
 */
export function OrderJourney({
  status,
  mascot,
  tableNumber,
}: {
  status: Exclude<KotStatus, "cancelled">;
  mascot: MascotConfig;
  tableNumber: number;
}) {
  const wide = useMediaQuery("(min-width: 1024px)");
  const clipId = useId();
  const current = STAGE_INDEX[status];

  const g = wide
    ? { row: 158, active: 224, width: 200, left: 52, right: 148, road: 32, node: 60, offset: 56 }
    : { row: 92, active: 206, width: 104, left: 32, right: 72, road: 22, node: 48, offset: 44 };

  const tops: number[] = [];
  let total = 0;
  STAGES.forEach((_, i) => {
    tops.push(total);
    total += i === current ? g.active : g.row;
  });
  const points = STAGES.map((_, i) => ({ x: i % 2 === 0 ? g.left : g.right, y: tops[i] + g.offset }));
  const mid = g.width / 2;
  const all = [{ x: mid, y: 0 }, ...points, { x: mid, y: total }];
  const d = all
    .slice(1)
    .reduce((path, p, i) => {
      const q = all[i];
      const half = (q.y + p.y) / 2;
      return `${path} C ${q.x} ${half} ${p.x} ${half} ${p.x} ${p.y}`;
    }, `M ${all[0].x} ${all[0].y}`);

  const move = { duration: 0.9, ease: [0.45, 0, 0.2, 1] as const };
  const line = firstLine(mascot.number, status as DialogueEvent);
  const mascotOnLeft = wide && current % 2 === 1;

  return (
    <div className="relative" style={{ height: total }}>
      <svg
        key={wide ? "wide" : "narrow"}
        aria-hidden
        width={g.width}
        height={total}
        className="absolute left-0 top-0 overflow-visible lg:left-1/2 lg:-translate-x-1/2"
        fill="none"
      >
        <defs>
          <clipPath id={clipId}>
            <motion.rect
              x={-40}
              y={-20}
              width={g.width + 80}
              initial={false}
              animate={{ height: (current === STAGES.length - 1 ? total : points[current].y) + 20 }}
              transition={move}
            />
          </clipPath>
        </defs>
        <motion.path initial={false} animate={{ d }} transition={move} stroke="#E3E2DB" strokeWidth={g.road} strokeLinecap="round" />
        <motion.path initial={false} animate={{ d }} transition={move} stroke="#fff" strokeWidth={wide ? 3.5 : 2.5} strokeDasharray="10 12" />
        <g clipPath={`url(#${clipId})`}>
          <motion.path initial={false} animate={{ d }} transition={move} stroke="var(--ink)" strokeWidth={g.road} strokeLinecap="round" />
          <motion.path initial={false} animate={{ d }} transition={move} stroke="var(--yellow)" strokeWidth={wide ? 3.5 : 2.5} strokeDasharray="10 12" />
        </g>
      </svg>

      <ol aria-label="Order progress">
        {STAGES.map((stage, i) => {
          const done = i < current || status === "served";
          const active = i === current;
          const Icon = done ? Check : stage.icon;
          const textLeft = i % 2 === 0;
          const waiting = active && status === "held";
          return (
            <motion.li
              key={stage.title}
              initial={false}
              animate={{ y: tops[i] }}
              transition={move}
              aria-current={active ? "step" : undefined}
              className="absolute inset-x-0 top-0"
            >
              <span
                className="absolute left-0 lg:left-1/2"
                style={{ transform: `translate(${points[i].x - (wide ? mid : 0) - g.node / 2}px, ${g.offset - g.node / 2}px)` }}
              >
                <motion.span
                  initial={false}
                  animate={{ scale: active ? 1.12 : 1 }}
                  className={`flex items-center justify-center rounded-full border-[3px] ${
                    done || active ? "border-[var(--ink)] bg-[var(--yellow)] text-[var(--ink)]" : "border-[#D6D5CD] bg-white text-[#85868B]"
                  }`}
                  style={{ width: g.node, height: g.node }}
                >
                  <Icon className={wide ? "h-6 w-6" : "h-5 w-5"} strokeWidth={2.5} aria-hidden />
                </motion.span>
              </span>
              <div
                className={`absolute left-[118px] right-0 lg:w-[calc(50%-130px)] ${
                  textLeft ? "lg:left-0 lg:right-auto lg:text-right" : "lg:left-auto lg:right-0"
                }`}
                style={{ top: g.offset - (wide ? 26 : 20) }}
              >
                <h3 className={`tb-display text-xl lg:text-[1.7rem] ${done || active ? "" : "text-[#74757B]"}`}>
                  {waiting ? "Waiting for staff" : stage.title}
                </h3>
                <p className={`mt-1 text-[13px] leading-snug lg:text-[15px] ${active ? "text-[var(--ink)]" : "text-[var(--muted)]"}`}>
                  {waiting ? "They confirm your table, then the kitchen starts." : stage.note}
                </p>
                <span className="sr-only">{active ? "Current step" : done ? "Done" : "Not started"}</span>
              </div>
            </motion.li>
          );
        })}
      </ol>

      {/* One mascot travels down the road as the real status changes. */}
      <motion.div
        initial={false}
        animate={{ y: tops[current] + (wide ? 22 : 78) }}
        transition={{ type: "spring", stiffness: 70, damping: 15 }}
        className={`pointer-events-none absolute left-[112px] right-0 top-0 lg:w-[calc(50%-120px)] ${
          mascotOnLeft ? "lg:left-0 lg:right-auto" : "lg:left-auto lg:right-0"
        }`}
      >
        <div className="flex items-end gap-1 lg:gap-3">
          <div className="relative w-[104px] shrink-0 lg:w-[168px]">
            <span
              aria-hidden
              className="absolute inset-x-[4%] bottom-[3%] top-[12%] rounded-t-full rounded-b-[14px]"
              style={{ background: "linear-gradient(180deg, var(--m-soft), var(--m-mid))" }}
            />
            <Mascot tableNumber={tableNumber} state={MASCOT_STATE[status]} decorative shadow={false} className="w-full" />
          </div>
          <MascotSpeechBubble text={line} live className="mb-10 min-w-0 max-w-[190px] lg:mb-24" />
        </div>
      </motion.div>
    </div>
  );
}
