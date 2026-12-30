"use client";

import { forwardRef } from "react";
import { motion } from "framer-motion";
import { Sparkles, Wand2 } from "lucide-react";
import type { MascotConfig, MascotState } from "@/lib/mascots";
import { springMascot } from "@/lib/customer/motion";
import { Mascot } from "./Mascot";
import { MascotEffects } from "./MascotEffects";
import { MascotSpeechBubble } from "./MascotSpeechBubble";
import { Marker, Star } from "./Doodles";
import { useGreeting } from "./hooks";

export const MenuHero = forwardRef<
  HTMLElement,
  {
    mascot: MascotConfig;
    tableNumber: number;
    showMascot: boolean;
    state: MascotState;
    line: string;
    burst: number;
    onMascotTap: () => void;
    onHelp: () => void;
    onSurprise: () => void;
  }
>(function MenuHero(
  { mascot, tableNumber, showMascot, state, line, burst, onMascotTap, onHelp, onSurprise },
  ref,
) {
  const greeting = useGreeting();
  return (
    <section ref={ref} className="px-4 pt-2 md:px-8 md:pt-6">
      <div
        className="relative rounded-[32px] px-5 pb-5 pt-6 md:min-h-[460px] md:px-12 md:pb-12 md:pt-14"
        style={{ background: "linear-gradient(180deg, var(--m-soft), var(--m-mid))" }}
      >
        <Star className="absolute right-6 top-5 h-6 w-6 text-[var(--yellow)] md:left-[53%] md:right-auto md:top-10 md:h-8 md:w-8" />
        <div className="md:max-w-[56%]">
          <p className="text-sm font-bold text-[var(--m-deep)] md:text-base">{greeting}!</p>
          <h1 className="tb-display mt-1.5 text-[clamp(1.95rem,10vw,2.6rem)] md:text-6xl lg:text-7xl">
            What are you <Marker delay={0.5}>craving</Marker> today?
          </h1>
        </div>

        <div className="mt-4 flex items-end justify-between gap-1 md:mt-8 md:block">
          <div className="flex shrink-0 flex-col items-stretch gap-2.5 md:items-start md:gap-6">
            <MascotSpeechBubble
              text={line}
              tail="right"
              className="flex min-h-[62px] w-0 min-w-full items-end md:absolute md:bottom-5 lg:bottom-14 md:right-[37%] md:min-w-0 md:z-10 md:w-[240px] md:justify-end"
            />
            <div className="flex flex-col gap-2 md:flex-row">
              <button type="button" onClick={onHelp} className="tb-btn tb-btn-dark px-4 min-[380px]:px-5">
                <Sparkles className="h-4 w-4" aria-hidden /> Help me choose
              </button>
              <button type="button" onClick={onSurprise} className="tb-btn bg-white px-4 min-[380px]:px-5">
                <Wand2 className="h-4 w-4" aria-hidden /> Surprise me
              </button>
            </div>
            <span className="tb-hand hidden -rotate-2 text-2xl text-[var(--m-deep)] lg:block">
              {mascot.name}, {mascot.tagline}
            </span>
          </div>

          <div className="-mr-3 aspect-square min-w-0 max-w-[220px] flex-1 md:absolute md:bottom-8 md:right-10 md:mr-0 md:w-[36%] md:max-w-[380px]">
            {showMascot && (
              <motion.button
                type="button"
                layoutId="buddy"
                transition={springMascot}
                onClick={onMascotTap}
                aria-label={`Say hi to ${mascot.name}`}
                className="relative block w-full cursor-pointer"
              >
                <Mascot tableNumber={tableNumber} state={state} decorative className="w-full" />
                <MascotEffects effect={mascot.effect} burst={burst} />
              </motion.button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
});
