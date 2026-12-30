"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, Plus, RefreshCw } from "lucide-react";
import type { MascotConfig, MascotState } from "@/lib/mascots";
import { CHEF_SPECIAL_ITEM_IDS } from "@/lib/customer/config";
import { firstLine } from "@/lib/customer/dialogue";
import {
  getBudgetCaps,
  getMealSlots,
  isOrderable,
  matchIntent,
  type Dish,
  type Intent,
} from "@/lib/customer/recommend";
import { formatPaise } from "@/lib/format";
import { easeOut, springMascot } from "@/lib/customer/motion";
import { DishImage } from "./FoodArt";
import { Mascot } from "./Mascot";
import { MascotEffects } from "./MascotEffects";
import { MascotSpeechBubble } from "./MascotSpeechBubble";
import { MealBuilder } from "./MealBuilder";
import { Sheet } from "./Sheet";
import { SurpriseMe } from "./SurpriseMe";

export type AssistantView = "home" | "budget" | "results" | "surprise" | "meal";

const INTENTS: { intent: Intent; label: string; hint: string; colour: string }[] = [
  { intent: "hungry", label: "I'm really hungry", hint: "Proper mains", colour: "var(--yellow-soft)" },
  { intent: "quick", label: "Just a quick bite", hint: "Starters", colour: "var(--peach)" },
  { intent: "sweet", label: "Something sweet", hint: "Desserts", colour: "var(--pink)" },
  { intent: "refreshing", label: "Something refreshing", hint: "Drinks", colour: "var(--green)" },
];

export interface AssistantProps {
  mascot: MascotConfig;
  tableNumber: number;
  /** Every dish on the menu */
  dishes: Dish[];
  /** Dishes inside the filter the customer has active, if any */
  scope: { label: string; dishes: Dish[] } | null;
  cartQty: (id: string) => number;
  canAdd: boolean;
  onAdd: (dish: Dish) => void;
  onAddMany: (dishes: Dish[]) => void;
  onOpenDish: (dish: Dish) => void;
  onClose: () => void;
}

/** Mounted fresh on each open, so state always starts from `initialView`. */
export function RecommendationSheet({
  open,
  initialView,
  ...props
}: AssistantProps & { open: boolean; initialView: AssistantView }) {
  return (
    <Sheet open={open} onClose={props.onClose} label={`${props.mascot.name}'s suggestions`}>
      <Assistant initialView={initialView} {...props} />
    </Sheet>
  );
}

function Assistant({ initialView, ...props }: AssistantProps & { initialView: AssistantView }) {
  const { mascot, tableNumber, dishes, scope, cartQty, canAdd, onAdd, onAddMany, onOpenDish } = props;
  const [view, setView] = useState<AssistantView>(initialView);
  const [intent, setIntent] = useState<Intent>("picks");
  const [cap, setCap] = useState<number | null>(null);
  const [useScope, setUseScope] = useState(scope !== null);
  const [burst, setBurst] = useState(initialView === "results" ? 1 : 0);

  const pool = useScope && scope ? scope.dishes : dishes;
  const match = (i: Intent) => matchIntent(pool, i, CHEF_SPECIAL_ITEM_IDS, tableNumber);
  const matches = useMemo(
    () => matchIntent(pool, intent, CHEF_SPECIAL_ITEM_IDS, tableNumber),
    [pool, intent, tableNumber],
  );
  const caps = useMemo(() => getBudgetCaps(matches), [matches]);
  const results = cap === null ? matches : matches.filter((d) => d.item.price_paise <= cap);
  const intents = INTENTS.filter((o) => match(o.intent).length > 0);
  const hasAny = pool.some(isOrderable);
  const canBuildMeal = getMealSlots(dishes).length > 0;

  const reveal = (nextCap: number | null) => {
    setCap(nextCap);
    setView("results");
    setBurst((b) => b + 1);
  };
  const choose = (next: Intent) => {
    setIntent(next);
    setCap(null);
    if (getBudgetCaps(match(next)).length > 0 && next !== "picks") setView("budget");
    else reveal(null);
  };

  const lines: Record<AssistantView, string> = {
    home: firstLine(mascot.number, "recommend"),
    budget: "What's your budget?",
    results: results.length > 0 ? firstLine(mascot.number, "found") : firstLine(mascot.number, "no_results"),
    surprise: "",
    meal: "Let's build you a whole meal.",
  };
  const states: Record<AssistantView, MascotState> = {
    home: "recommending",
    budget: "thinking",
    results: "excited",
    surprise: "excited",
    meal: "recommending",
  };

  return (
    <div className="px-5 pb-[calc(1.5rem+var(--safe-b))] pt-5">
      {view !== "home" && (
        <button
          type="button"
          onClick={() => setView(view === "results" && caps.length > 0 && intent !== "picks" ? "budget" : "home")}
          className="tb-btn tb-btn-sm -ml-3 mb-1 text-[var(--muted)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden /> Back
        </button>
      )}

      {view === "surprise" ? (
        <SurpriseMe {...props} dishes={pool} />
      ) : (
        <>
          <div className={`flex items-end gap-3 pr-12 ${view === "home" ? "" : "-mt-1"}`}>
            <motion.div layout="position" transition={springMascot} className="relative">
              <Mascot tableNumber={tableNumber} state={states[view]} decorative className="w-[104px]" />
              <MascotEffects effect={mascot.effect} burst={burst} spread={80} />
            </motion.div>
            <MascotSpeechBubble text={lines[view]} live className="mb-9 min-w-0" />
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={view}
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.18 }}
              className="mt-4"
            >
              {view === "home" && (
                <>
                  {scope && (
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 rounded-[18px] bg-[#F4F3EE] py-1 pl-4 pr-1 text-sm">
                      <span className="font-semibold">Looking in {useScope ? scope.label : "the whole menu"}</span>
                      <button type="button" onClick={() => setUseScope((v) => !v)} className="tb-btn tb-btn-sm underline underline-offset-4">
                        {useScope ? "Search whole menu" : `Only ${scope.label}`}
                      </button>
                    </div>
                  )}
                  {!hasAny ? (
                    <p className="py-6 text-center text-[15px] text-[var(--muted)]">
                      Nothing here is available right now. Try the whole menu or ask our staff.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 gap-2.5">
                      {intents.map((o) => (
                        <button
                          key={o.intent}
                          type="button"
                          onClick={() => choose(o.intent)}
                          className="flex min-h-[92px] cursor-pointer flex-col justify-between rounded-[22px] p-4 text-left transition-transform active:scale-[0.97]"
                          style={{ background: o.colour }}
                        >
                          <span className="text-base font-extrabold leading-tight tracking-tight">{o.label}</span>
                          <span className="mt-2 text-[13px] font-semibold text-[#4B4C52]">{o.hint}</span>
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => choose("picks")}
                        className="flex min-h-[92px] cursor-pointer flex-col justify-between rounded-[22px] bg-[var(--m-mid)] p-4 text-left transition-transform active:scale-[0.97]"
                      >
                        <span className="text-base font-extrabold leading-tight tracking-tight">Show me your picks</span>
                        <span className="mt-2 text-[13px] font-semibold text-[var(--m-deep)]">Chosen by {mascot.name}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setView("surprise")}
                        className="flex min-h-[92px] cursor-pointer flex-col justify-between rounded-[22px] bg-[var(--ink)] p-4 text-left text-white transition-transform active:scale-[0.97]"
                      >
                        <span className="text-base font-extrabold leading-tight tracking-tight">Surprise me</span>
                        <span className="mt-2 text-[13px] font-semibold text-white/75">One lucky dish</span>
                      </button>
                    </div>
                  )}
                  {canBuildMeal && (
                    <button
                      type="button"
                      onClick={() => setView("meal")}
                      className="mt-2.5 flex min-h-[64px] w-full cursor-pointer items-center justify-between rounded-[22px] bg-white px-4 text-left shadow-[inset_0_0_0_1.5px_var(--line)] transition-transform active:scale-[0.98]"
                    >
                      <span>
                        <span className="block text-base font-extrabold tracking-tight">Build my meal</span>
                        <span className="text-[13px] font-semibold text-[var(--muted)]">A main, a drink and something extra</span>
                      </span>
                      <ArrowRight className="h-5 w-5" aria-hidden />
                    </button>
                  )}
                </>
              )}

              {view === "budget" && (
                <div className="flex flex-col gap-2.5">
                  {caps.map((c) => (
                    <button key={c} type="button" onClick={() => reveal(c)} className="tb-btn tb-btn-light min-h-[56px] justify-between text-base">
                      Up to {formatPaise(c)} <ArrowRight className="h-4 w-4" aria-hidden />
                    </button>
                  ))}
                  <button type="button" onClick={() => reveal(null)} className="tb-btn tb-btn-dark min-h-[56px] justify-between text-base">
                    Any budget <ArrowRight className="h-4 w-4" aria-hidden />
                  </button>
                </div>
              )}

              {view === "results" && (
                <Results
                  key={`${intent}-${cap}`}
                  results={results}
                  title={
                    intent === "picks"
                      ? CHEF_SPECIAL_ITEM_IDS.length > 0
                        ? "Chef's specials"
                        : `${mascot.name}'s picks`
                      : "Recommended for you"
                  }
                  cap={cap}
                  cartQty={cartQty}
                  canAdd={canAdd}
                  onAdd={onAdd}
                  onOpenDish={onOpenDish}
                />
              )}

              {view === "meal" && <MealBuilder dishes={dishes} tableNumber={tableNumber} canAdd={canAdd} onAddMany={onAddMany} />}
            </motion.div>
          </AnimatePresence>
        </>
      )}
    </div>
  );
}

function Results({
  results,
  title,
  cap,
  cartQty,
  canAdd,
  onAdd,
  onOpenDish,
}: {
  results: Dish[];
  title: string;
  cap: number | null;
} & Pick<AssistantProps, "cartQty" | "canAdd" | "onAdd" | "onOpenDish">) {
  // Three slots pointing into `results`; "another" moves a slot to the next unseen dish.
  const [slots, setSlots] = useState(() => results.slice(0, 3).map((_, i) => i));
  const [next, setNext] = useState(3);
  const swap = (slot: number) => {
    let candidate = next % results.length;
    while (slots.includes(candidate)) candidate = (candidate + 1) % results.length;
    setSlots((s) => s.map((v, i) => (i === slot ? candidate : v)));
    setNext(candidate + 1);
  };

  return (
    <>
      <h2 className="tb-display text-2xl">{title}</h2>
      <ul className="mt-3 space-y-2.5">
        {slots.map((index, slot) => {
          const dish = results[index];
          const inCart = cartQty(dish.item.id);
          return (
            <motion.li
              key={slot}
              initial={{ opacity: 0, y: 26, rotate: slot % 2 ? 2 : -2 }}
              animate={{ opacity: 1, y: 0, rotate: 0 }}
              transition={{ ...springMascot, delay: 0.12 + slot * 0.09 }}
              className="rounded-[24px] bg-white p-2.5 shadow-[0_0_0_1px_var(--line)]"
            >
              <motion.div key={dish.item.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={easeOut} className="flex gap-3">
                <button type="button" onClick={() => onOpenDish(dish)} aria-label={`See ${dish.item.name}`} className="shrink-0 cursor-pointer rounded-[18px]">
                  <DishImage dish={dish} className="h-[104px] w-[92px] rounded-[18px]" />
                </button>
                <div className="min-w-0 flex-1 pt-0.5">
                  <div className="flex items-start justify-between gap-2 pr-1">
                    <h3 className="text-base font-extrabold leading-tight tracking-tight">{dish.item.name}</h3>
                    <span className="text-[15px] font-extrabold tabular-nums">{formatPaise(dish.item.price_paise)}</span>
                  </div>
                  <p className="mt-0.5 line-clamp-1 text-[13px] text-[var(--muted)]">
                    From {dish.categoryName}
                    {cap !== null && `, within ${formatPaise(cap)}`}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <button type="button" disabled={!canAdd} onClick={() => onAdd(dish)} className="tb-btn tb-btn-sm bg-[var(--yellow)]">
                      {inCart > 0 ? <Check className="h-4 w-4" aria-hidden /> : <Plus className="h-4 w-4" aria-hidden />}
                      {inCart > 0 ? `${inCart} in cart` : "Add"}
                    </button>
                    {results.length > slots.length && (
                      <button
                        type="button"
                        onClick={() => swap(slot)}
                        aria-label={`Show another option instead of ${dish.item.name}`}
                        className="tb-btn tb-btn-sm px-3 text-[var(--muted)]"
                      >
                        <RefreshCw className="h-4 w-4" aria-hidden /> Another
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            </motion.li>
          );
        })}
      </ul>
    </>
  );
}
