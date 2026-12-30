"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import type { Dish } from "@/lib/customer/recommend";
import type { MascotConfig } from "@/lib/mascots";
import { MAX_ITEM_QTY } from "@/lib/constants";
import { formatPaise } from "@/lib/format";
import { springMascot } from "@/lib/customer/motion";
import { DishImage } from "./FoodArt";
import { FavouriteButton } from "./FavouriteButton";
import { Mascot } from "./Mascot";
import { MascotSpeechBubble } from "./MascotSpeechBubble";
import { QuantityStepper } from "./QuantityStepper";
import { Sheet } from "./Sheet";

export function FoodDetailSheet({
  dish,
  open,
  ...rest
}: {
  /** Kept while the sheet animates out */
  dish: Dish | null;
  open: boolean;
  mascot: MascotConfig;
  tableNumber: number;
  line: string;
  inCart: number;
  disabled: boolean;
  favourite: boolean;
  related: Dish[];
  gstTotalPercent: string;
  onClose: () => void;
  onAdd: (dish: Dish, quantity: number) => void;
  onToggleFavourite: (id: string) => void;
  onOpen: (dish: Dish) => void;
}) {
  if (!dish) return null;
  return <DetailBody key={dish.item.id} dish={dish} open={open} {...rest} />;
}

function DetailBody({
  dish,
  open,
  tableNumber,
  line,
  inCart,
  disabled,
  favourite,
  related,
  gstTotalPercent,
  onClose,
  onAdd,
  onToggleFavourite,
  onOpen,
}: Omit<Parameters<typeof FoodDetailSheet>[0], "dish"> & { dish: Dish }) {
  const [quantity, setQuantity] = useState(1);
  const { item } = dish;
  const room = MAX_ITEM_QTY - inCart;
  const amount = Math.min(quantity, Math.max(room, 1));
  const blocked = disabled || !item.available || room <= 0;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      label={item.name}
      footer={
        <div className="flex gap-2.5">
          {item.available && (
            <QuantityStepper
              name={item.name}
              quantity={amount}
              min={1}
              disabled={blocked}
              onChange={(d) => setQuantity(Math.min(Math.max(room, 1), Math.max(1, amount + d)))}
              className="h-[52px] w-[120px] shrink-0"
            />
          )}
          <button
            type="button"
            disabled={blocked}
            onClick={() => onAdd(dish, amount)}
            className="tb-btn min-h-[52px] flex-1 bg-[var(--yellow)] px-3"
          >
            {!item.available
              ? "Sold out today"
              : room <= 0
                ? `Limit of ${MAX_ITEM_QTY} reached`
                : `Add ${formatPaise(item.price_paise * amount)}`}
          </button>
        </div>
      }
    >
      <motion.div
        initial={{ scale: 1.06 }}
        animate={{ scale: 1 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="relative"
      >
        <DishImage dish={dish} eager className="h-[min(38dvh,300px)] w-full rounded-b-[32px]" />
      </motion.div>

      <div className="relative px-5 pb-6">
        <div className="pointer-events-none -mt-12 flex items-end justify-end gap-2">
          <MascotSpeechBubble text={line} tail="right" className="mb-7 max-w-[210px]" />
          <motion.div initial={{ x: 90, rotate: 14 }} animate={{ x: 0, rotate: 0 }} transition={{ ...springMascot, delay: 0.25 }}>
            <Mascot tableNumber={tableNumber} state="excited" decorative className="w-[92px]" />
          </motion.div>
        </div>

        <p className="mt-2 text-sm font-bold text-[var(--m-deep)]">{dish.categoryName}</p>
        <div className="mt-1 flex items-start justify-between gap-3">
          <h2 className="tb-display text-[2rem]">{item.name}</h2>
          <FavouriteButton
            name={item.name}
            active={favourite}
            onToggle={() => onToggleFavourite(item.id)}
            className="shadow-[inset_0_0_0_1.5px_var(--line)]"
          />
        </div>
        <p className="mt-2 text-xl font-extrabold tabular-nums">
          {formatPaise(item.price_paise)}{" "}
          <span className="text-xs font-semibold text-[var(--muted)]">+ {gstTotalPercent} GST on the bill</span>
        </p>
        {item.description && (
          <p className="mt-3 max-w-[60ch] text-[15px] leading-relaxed text-[var(--muted)]">{item.description}</p>
        )}
        {inCart > 0 && <p className="mt-3 text-sm font-bold">{inCart} already in your cart</p>}

        {related.length > 0 && (
          <div className="mt-6">
            <h3 className="text-base font-extrabold tracking-tight">More from {dish.categoryName}</h3>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {related.map((r) => (
                <button key={r.item.id} type="button" onClick={() => onOpen(r)} className="cursor-pointer rounded-[18px] text-left">
                  <DishImage dish={r} className="h-20 w-full rounded-[18px]" />
                  <span className="mt-1.5 line-clamp-2 text-[13px] font-bold leading-tight">{r.item.name}</span>
                  <span className="text-xs font-semibold text-[var(--muted)]">{formatPaise(r.item.price_paise)}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </Sheet>
  );
}
