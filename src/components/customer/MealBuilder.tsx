"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, RefreshCw } from "lucide-react";
import { getMealSlots, type Dish } from "@/lib/customer/recommend";
import { formatPaise } from "@/lib/format";
import { springPop } from "@/lib/customer/motion";
import { DishImage } from "./FoodArt";

export function MealBuilder({
  dishes,
  tableNumber,
  canAdd,
  onAddMany,
}: {
  dishes: Dish[];
  tableNumber: number;
  canAdd: boolean;
  onAddMany: (dishes: Dish[]) => void;
}) {
  const slots = useMemo(() => getMealSlots(dishes), [dishes]);
  const [turn, setTurn] = useState<Record<string, number>>({});
  const [skipped, setSkipped] = useState<Record<string, boolean>>({});

  const chosen = slots.map((slot) => ({
    slot,
    dish: slot.options[(tableNumber + (turn[slot.key] ?? 0)) % slot.options.length],
    included: !skipped[slot.key],
  }));
  const selected = chosen.filter((c) => c.included).map((c) => c.dish);
  const total = selected.reduce((sum, d) => sum + d.item.price_paise, 0);

  return (
    <div>
      <ul className="space-y-2">
        {chosen.map(({ slot, dish, included }) => (
          <li key={slot.key} className="flex items-center gap-3 rounded-[24px] bg-white p-2.5 shadow-[0_0_0_1px_var(--line)]">
            <button
              type="button"
              role="checkbox"
              aria-checked={included}
              aria-label={`Include ${dish.item.name}`}
              onClick={() => setSkipped((s) => ({ ...s, [slot.key]: included }))}
              className="tb-icon-btn -mr-2"
            >
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-[9px] ${
                  included ? "bg-[var(--ink)] text-white" : "shadow-[inset_0_0_0_2px_#B9B8B1]"
                }`}
              >
                {included && <Check className="h-4 w-4" strokeWidth={3} />}
              </span>
            </button>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={dish.item.id}
                initial={{ opacity: 0, rotateY: 70 }}
                animate={{ opacity: included ? 1 : 0.4, rotateY: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.08 } }}
                transition={springPop}
                className="flex min-w-0 flex-1 items-center gap-3"
              >
                <DishImage dish={dish} className="h-16 w-16 shrink-0 rounded-[18px]" />
                <span className="min-w-0">
                  <span className="block text-xs font-bold text-[var(--muted)]">{slot.label}</span>
                  <span className="block text-[15px] font-extrabold leading-tight tracking-tight">{dish.item.name}</span>
                  <span className="text-sm font-bold tabular-nums">{formatPaise(dish.item.price_paise)}</span>
                </span>
              </motion.div>
            </AnimatePresence>
            {slot.options.length > 1 && (
              <button
                type="button"
                onClick={() => setTurn((t) => ({ ...t, [slot.key]: (t[slot.key] ?? 0) + 1 }))}
                aria-label={`Swap ${dish.item.name} for another ${slot.label.toLowerCase()}`}
                className="tb-icon-btn bg-[#F4F3EE]"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            )}
          </li>
        ))}
      </ul>
      <button
        type="button"
        disabled={!canAdd || selected.length === 0}
        onClick={() => onAddMany(selected)}
        className="tb-btn mt-4 min-h-[54px] w-full justify-between bg-[var(--yellow)] text-base"
      >
        <span>Add selected items</span>
        <span className="tabular-nums">{formatPaise(total)}</span>
      </button>
      <p className="mt-2 text-center text-xs text-[var(--muted)]">Regular menu prices, before GST.</p>
    </div>
  );
}
