"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Plus, Shuffle } from "lucide-react";
import { getLines } from "@/lib/customer/dialogue";
import { isOrderable, pickRandom, type Dish } from "@/lib/customer/recommend";
import { formatPaise } from "@/lib/format";
import { springMascot } from "@/lib/customer/motion";
import { DishImage } from "./FoodArt";
import { Mascot } from "./Mascot";
import { MascotEffects } from "./MascotEffects";
import { MascotSpeechBubble } from "./MascotSpeechBubble";
import type { AssistantProps } from "./RecommendationSheet";

const SHUFFLE_STEP_MS = 120;
const SHUFFLE_STEPS = 7;

export function SurpriseMe({
  mascot,
  tableNumber,
  dishes,
  cartQty,
  canAdd,
  onAdd,
  onOpenDish,
}: Pick<AssistantProps, "mascot" | "tableNumber" | "dishes" | "cartQty" | "canAdd" | "onAdd" | "onOpenDish">) {
  const reduced = useReducedMotion();
  const open = dishes.filter(isOrderable);
  const [frame, setFrame] = useState(0);
  const [rolling, setRolling] = useState(true);
  const [dish, setDish] = useState<Dish | null>(null);
  const [round, setRound] = useState(0);
  const last = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const pool = useRef(dishes);
  useEffect(() => {
    pool.current = dishes;
  });

  const roll = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    const finish = () => {
      const pick = pickRandom(pool.current, last.current);
      last.current = pick?.item.id ?? null;
      setDish(pick);
      setRolling(false);
      setRound((r) => r + 1);
    };
    if (reduced) {
      finish();
      return;
    }
    setRolling(true);
    let step = 0;
    timer.current = setInterval(() => {
      step += 1;
      setFrame((f) => f + 1);
      if (step >= SHUFFLE_STEPS) {
        if (timer.current) clearInterval(timer.current);
        finish();
      }
    }, SHUFFLE_STEP_MS);
  }, [reduced]);

  useEffect(() => {
    roll();
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [roll]);

  if (open.length === 0) {
    return <p className="py-10 text-center text-[15px] text-[var(--muted)]">Nothing is available to pick from right now.</p>;
  }

  const lines = getLines(mascot.number, "surprise");
  const inCart = dish ? cartQty(dish.item.id) : 0;
  const deck = [0, 1, 2].map((i) => open[(frame + i) % open.length]);

  return (
    <div className="text-center">
      <div className="flex items-end justify-center gap-2 pr-10">
        <Mascot tableNumber={tableNumber} state={rolling ? "thinking" : "excited"} decorative className="w-[92px]" />
        <MascotSpeechBubble live text={rolling ? "Hmm, let me think..." : lines[(round + 1) % lines.length]} className="mb-8 max-w-[210px]" />
      </div>

      <div className="relative mx-auto mt-3 h-[212px] w-full max-w-[300px]">
        <AnimatePresence mode="popLayout" initial={false}>
          {rolling ? (
            <motion.div key="deck" exit={{ opacity: 0, transition: { duration: 0.08 } }} className="absolute inset-0">
              {deck.map((d, i) => (
                <motion.div
                  key={i}
                  animate={{ x: (i - 1) * 34, rotate: (i - 1) * 9 + (frame % 2 ? 3 : -3), y: frame % 2 ? -5 : 5 }}
                  transition={{ duration: 0.12 }}
                  className="absolute inset-0 m-auto h-[176px] w-[164px] overflow-hidden rounded-[28px] border-[5px] border-white shadow-[0_10px_24px_-10px_rgba(21,22,25,0.4)]"
                >
                  <DishImage dish={d} className="h-full w-full" />
                </motion.div>
              ))}
              <motion.span
                aria-hidden
                animate={{ rotate: [-12, 12, -12], scale: [1, 1.15, 1] }}
                transition={{ duration: 0.5, repeat: 2 }}
                className="absolute inset-0 m-auto flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-[var(--ink)] bg-[var(--yellow)] text-3xl font-extrabold"
              >
                ?
              </motion.span>
            </motion.div>
          ) : (
            dish && (
              <motion.button
                key={`dish-${round}`}
                type="button"
                onClick={() => onOpenDish(dish)}
                aria-label={`See ${dish.item.name}`}
                initial={{ scale: 0.6, rotate: -10 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={springMascot}
                className="absolute inset-0 cursor-pointer overflow-hidden rounded-[32px]"
              >
                <DishImage dish={dish} eager className="h-full w-full" />
              </motion.button>
            )
          )}
        </AnimatePresence>
        <MascotEffects effect={mascot.effect} burst={rolling ? 0 : round} spread={150} count={12} />
      </div>

      <div className="mt-4 min-h-[136px]">
        {!rolling && dish && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <h2 className="tb-display text-[2rem]">{dish.item.name}</h2>
            <p className="mt-1 text-lg font-extrabold tabular-nums">{formatPaise(dish.item.price_paise)}</p>
            <div className="mt-4 flex justify-center gap-2.5">
              <button type="button" disabled={!canAdd} onClick={() => onAdd(dish)} className="tb-btn bg-[var(--yellow)]">
                {inCart > 0 ? <Check className="h-4 w-4" aria-hidden /> : <Plus className="h-4 w-4" aria-hidden />}
                {inCart > 0 ? `${inCart} in cart` : "Add to cart"}
              </button>
              {open.length > 1 && (
                <button type="button" onClick={roll} className="tb-btn tb-btn-light">
                  <Shuffle className="h-4 w-4" aria-hidden /> Try again
                </button>
              )}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
