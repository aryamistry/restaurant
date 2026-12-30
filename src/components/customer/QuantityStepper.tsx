"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Minus, Plus } from "lucide-react";
import { MAX_ITEM_QTY } from "@/lib/constants";

export function QuantityStepper({
  name,
  quantity,
  onChange,
  min = 0,
  disabled = false,
  className = "",
}: {
  name: string;
  quantity: number;
  onChange: (delta: 1 | -1) => void;
  min?: number;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={`Quantity of ${name}`}
      className={`inline-flex h-11 items-center justify-between rounded-full bg-[var(--ink)] text-white ${className}`}
    >
      <button
        type="button"
        onClick={() => onChange(-1)}
        disabled={disabled || quantity <= min}
        aria-label={`Remove one ${name}`}
        className="tb-icon-btn tb-dark-focus disabled:opacity-35"
      >
        <Minus className="h-4 w-4" strokeWidth={3} />
      </button>
      <span className="relative inline-flex h-6 w-6 items-center justify-center overflow-hidden text-sm font-extrabold tabular-nums">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={quantity}
            initial={{ y: 14, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -14, opacity: 0 }}
            transition={{ duration: 0.16 }}
          >
            {quantity}
          </motion.span>
        </AnimatePresence>
      </span>
      <button
        type="button"
        onClick={() => onChange(1)}
        disabled={disabled || quantity >= MAX_ITEM_QTY}
        aria-label={`Add one more ${name}`}
        className="tb-icon-btn tb-dark-focus disabled:opacity-35"
      >
        <Plus className="h-4 w-4" strokeWidth={3} />
      </button>
    </div>
  );
}
