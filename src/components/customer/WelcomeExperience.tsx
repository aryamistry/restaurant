"use client";

import { motion } from "framer-motion";
import { ArrowRight, Sparkles, UtensilsCrossed } from "lucide-react";
import type { MascotConfig } from "@/lib/mascots";
import { firstLine } from "@/lib/customer/dialogue";
import { RESTAURANT_DISPLAY_NAME } from "@/lib/customer/config";
import { springMascot } from "@/lib/customer/motion";
import { Mascot } from "./Mascot";
import { CurlyArrow, Marker, MotionLines, Star } from "./Doodles";
import { useDialog } from "./Sheet";

const delay = (s: number) => ({ "--d": `${s}s` }) as React.CSSProperties;

/**
 * Entrance is CSS-driven, so it plays from first paint, and the buttons are
 * live throughout. The mascot shares layoutId "buddy" with the menu hero.
 */
export function WelcomeExperience({
  mascot,
  tableNumber,
  onExplore,
  onPicks,
}: {
  mascot: MascotConfig;
  tableNumber: number;
  onExplore: () => void;
  onPicks: () => void;
}) {
  const ref = useDialog<HTMLDivElement>(true, onExplore);
  const padded = String(tableNumber).padStart(2, "0");

  return (
    <motion.div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-label={`Welcome to table ${tableNumber}`}
      tabIndex={-1}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45, ease: "easeInOut" }}
      className="cust-welcome fixed inset-0 z-[60] overflow-y-auto overflow-x-hidden bg-[var(--paper)] outline-none"
    >
      <div className="mx-auto flex min-h-full max-w-6xl flex-col px-5 pb-[calc(1.25rem+var(--safe-b))] pt-4 md:px-10">
        <div className="tb-fade flex items-center justify-between">
          <span className="inline-flex items-center gap-2 text-sm font-extrabold tracking-tight">
            <UtensilsCrossed className="h-4 w-4" aria-hidden />
            {RESTAURANT_DISPLAY_NAME}
          </span>
          <button type="button" onClick={onExplore} className="tb-btn tb-btn-sm text-[var(--muted)]">
            Skip
          </button>
        </div>

        <div className="flex flex-1 flex-col items-center justify-center gap-4 lg:flex-row-reverse lg:justify-between lg:gap-10">
          <div className="relative flex w-full max-w-[340px] flex-col items-center lg:max-w-[460px]">
            <Star className="tb-fade absolute left-1 top-24 h-6 w-6 text-[var(--yellow)]" />
            <Star className="tb-fade absolute right-3 top-[58%] h-4 w-4 text-[var(--m-accent)]" />
            <MotionLines className="tb-fade absolute right-0 top-24 h-8 w-8" />

            <p
              className="tb-pop relative z-10 max-w-[270px] rounded-[20px] bg-[var(--ink)] px-5 py-3 text-center text-[15px] font-semibold leading-snug text-white"
              style={{ ...delay(0.85), transformOrigin: "50% 100%" }}
            >
              {firstLine(mascot.number, "intro")}
              <span aria-hidden className="absolute -bottom-1.5 left-1/2 h-3.5 w-3.5 -translate-x-1/2 rotate-45 rounded-[3px] bg-[var(--ink)]" />
            </p>

            <div className="relative mt-3 w-[min(66vw,30dvh,300px)] lg:w-[380px]">
              <span
                aria-hidden
                className="tb-blob absolute inset-x-[-9%] bottom-[2%] top-[9%] rounded-t-[999px] rounded-b-[36px]"
                style={{ background: "linear-gradient(180deg, var(--m-soft), var(--m-mid))" }}
              />
              <motion.div layoutId="buddy" transition={springMascot} className="relative">
                <div className={mascot.entranceClass}>
                  <Mascot tableNumber={tableNumber} state="welcome" className="w-full" />
                </div>
              </motion.div>
              <div className="absolute -left-[13%] bottom-[8%]">
                <span className="tb-badge-in block">
                  <span className="block -rotate-6 rounded-2xl border-2 border-[var(--ink)] bg-[var(--yellow)] px-3 py-1.5 text-center leading-none">
                    <span className="block text-[11px] font-bold">Table</span>
                    <span className="text-2xl font-extrabold tracking-tight">{padded}</span>
                  </span>
                </span>
              </div>
            </div>
          </div>

          <div className="w-full max-w-[440px] text-center lg:max-w-[540px] lg:text-left">
            <h1 className="tb-display tb-in text-[clamp(2rem,min(11.5vw,6.4dvh),4rem)] lg:text-7xl" style={delay(0.5)}>
              Let&rsquo;s find something <Marker delay={1}>delicious!</Marker>
            </h1>
            <p className="tb-in mt-3 text-[15px] text-[var(--muted)] lg:text-lg" style={delay(0.62)}>
              Table {padded}, meet {mascot.name}, your buddy for this meal.
            </p>
            <div className="tb-in sticky bottom-0 z-10 mt-4 flex flex-col gap-2.5 bg-[var(--paper)] pt-1 sm:flex-row sm:justify-center lg:justify-start" style={delay(0.7)}>
              <button type="button" onClick={onExplore} className="tb-btn tb-btn-dark min-h-[54px] text-base">
                Explore menu <ArrowRight className="h-5 w-5" aria-hidden />
              </button>
              <button type="button" onClick={onPicks} className="tb-btn tb-btn-light min-h-[54px] text-base">
                <Sparkles className="h-4 w-4" aria-hidden /> Show me your picks
              </button>
            </div>
            <div className="tb-fade mt-6 hidden items-end gap-2 text-[var(--m-deep)] lg:flex" style={delay(1.2)}>
              <CurlyArrow className="h-9 w-14 -scale-y-100" />
              <span className="tb-hand -rotate-2 text-2xl">{mascot.tagline}</span>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
