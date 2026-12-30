"use client";

import { memo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Plus } from "lucide-react";
import type { Dish } from "@/lib/customer/recommend";
import { formatPaise } from "@/lib/format";
import { cardVariants, tap } from "@/lib/customer/motion";
import { DishImage } from "./FoodArt";
import { FavouriteButton } from "./FavouriteButton";
import { QuantityStepper } from "./QuantityStepper";

/** Row on phones, tile from 768px up. */
export const MenuItemCard = memo(function MenuItemCard({
  dish,
  quantity,
  disabled,
  favourite,
  badge,
  onAdd,
  onUpdateQty,
  onToggleFavourite,
  onOpen,
}: {
  dish: Dish;
  quantity: number;
  disabled: boolean;
  favourite: boolean;
  badge?: string;
  onAdd: (dish: Dish, origin?: DOMRect) => void;
  onUpdateQty: (id: string, delta: number) => void;
  onToggleFavourite: (id: string) => void;
  onOpen: (dish: Dish) => void;
}) {
  const { item } = dish;
  const soldOut = !item.available;

  return (
    <motion.article
      variants={cardVariants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "0px 0px -24px 0px" }}
      className="relative flex gap-4 rounded-[26px] bg-white p-3 shadow-[0_0_0_1px_var(--line)] md:flex-col md:gap-0"
    >
      <div className="relative w-[116px] shrink-0 pb-5 md:w-full">
        <DishImage
          dish={dish}
          className={`h-[116px] w-full rounded-[20px] md:h-44 ${soldOut ? "opacity-55 grayscale" : ""}`}
        />
        <div className="absolute inset-x-1.5 bottom-0 z-10 md:left-auto md:right-3 md:w-[120px]">
          {soldOut ? (
            <span className="flex h-11 items-center justify-center rounded-full bg-[#EDECE6] text-[13px] font-bold text-[var(--muted)]">
              Sold out
            </span>
          ) : (
            <AnimatePresence mode="wait" initial={false}>
              {quantity > 0 ? (
                <motion.div key="qty" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.14 }}>
                  <QuantityStepper
                    name={item.name}
                    quantity={quantity}
                    disabled={disabled}
                    onChange={(d) => onUpdateQty(item.id, d)}
                    className="w-full"
                  />
                </motion.div>
              ) : (
                <motion.button
                  key="add"
                  type="button"
                  whileTap={tap}
                  disabled={disabled}
                  onClick={(e) => onAdd(dish, e.currentTarget.getBoundingClientRect())}
                  aria-label={`Add ${item.name}`}
                  className="flex h-11 w-full cursor-pointer items-center justify-center gap-1 rounded-full bg-[var(--yellow)] text-sm font-extrabold shadow-[0_0_0_3px_#fff] disabled:cursor-not-allowed disabled:bg-[#EDECE6] disabled:text-[var(--muted)]"
                >
                  <Plus className="h-4 w-4" strokeWidth={3} aria-hidden /> Add
                </motion.button>
              )}
            </AnimatePresence>
          )}
        </div>
      </div>

      <div className="min-w-0 flex-1 py-1 pr-10 md:px-2 md:pb-2 md:pr-2 md:pt-3">
        {badge && (
          <span className="mb-1.5 inline-block rounded-full bg-[var(--m-soft)] px-2.5 py-1 text-[11px] font-bold leading-none text-[var(--m-deep)]">
            {badge}
          </span>
        )}
        <h3 className="text-[17px] font-extrabold leading-tight tracking-tight">
          <button
            type="button"
            onClick={() => onOpen(dish)}
            className="cursor-pointer text-left after:absolute after:inset-0 after:rounded-[26px]"
          >
            {item.name}
          </button>
        </h3>
        <p className="mt-1.5 text-[17px] font-extrabold tabular-nums">{formatPaise(item.price_paise)}</p>
        {item.description && (
          <p className="mt-1.5 line-clamp-3 text-[13px] md:line-clamp-2 leading-normal text-[var(--muted)]">{item.description}</p>
        )}
      </div>
      <FavouriteButton
        name={item.name}
        active={favourite}
        onToggle={() => onToggleFavourite(item.id)}
        className="absolute right-1.5 top-1.5 z-10 md:right-4 md:top-4"
      />
    </motion.article>
  );
});
