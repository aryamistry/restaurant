"use client";

import { Minus, Plus, UtensilsCrossed } from "lucide-react";
import type { MenuItem } from "@/types/database";
import { formatPaise } from "@/lib/format";
import { MAX_ITEM_QTY } from "@/lib/constants";

export function MenuItemCard({
  item,
  quantity,
  disabled,
  onAdd,
  onIncrement,
  onDecrement,
}: {
  item: MenuItem;
  quantity: number;
  disabled?: boolean;
  onAdd: () => void;
  onIncrement: () => void;
  onDecrement: () => void;
}) {
  const soldOut = !item.available;
  const blocked = soldOut || disabled;

  return (
    <article
      className={`flex gap-3.5 rounded-2xl border bg-[var(--cust-surface)] p-3.5 transition-colors ${
        soldOut
          ? "border-[var(--cust-border)] opacity-65"
          : "border-[var(--cust-border)] shadow-[0_1px_2px_rgba(44,30,22,0.04)]"
      }`}
    >
      <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-[var(--cust-accent-soft)] flex items-center justify-center">
        {item.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.image_url}
            alt={item.name}
            className="h-full w-full object-cover"
          />
        ) : (
          <UtensilsCrossed className="w-7 h-7 text-[var(--cust-accent)]/70" />
        )}
        {soldOut && (
          <span className="absolute inset-x-0 bottom-0 bg-stone-900/80 text-white text-[10px] font-semibold uppercase tracking-wide text-center py-0.5">
            Sold out
          </span>
        )}
      </div>

      <div className="flex-1 min-w-0 flex flex-col justify-between">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-semibold text-[15px] leading-snug text-[var(--cust-text)]">
              {item.name}
            </h3>
            <span className="font-semibold text-sm text-[var(--cust-text)] whitespace-nowrap">
              {formatPaise(item.price_paise)}
            </span>
          </div>
          {item.description && (
            <p className="mt-1 text-xs leading-relaxed text-[var(--cust-muted)] line-clamp-2">
              {item.description}
            </p>
          )}
        </div>

        <div className="mt-2.5 flex items-center justify-between">
          {soldOut ? (
            <span className="text-xs font-medium text-red-700">Currently unavailable</span>
          ) : (
            <span className="text-[11px] text-[var(--cust-muted)]">Excl. GST</span>
          )}

          {!soldOut &&
            (quantity > 0 ? (
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--cust-accent)] bg-[var(--cust-accent-soft)] px-1.5 py-1">
                <button
                  type="button"
                  onClick={onDecrement}
                  aria-label={`Remove one ${item.name}`}
                  className="h-6 w-6 rounded-full bg-white text-[var(--cust-accent)] flex items-center justify-center shadow-sm active:scale-95"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="min-w-[1.25rem] text-center text-sm font-semibold text-[var(--cust-text)]">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={onIncrement}
                  disabled={disabled || quantity >= MAX_ITEM_QTY}
                  aria-label={`Add one more ${item.name}`}
                  className="h-6 w-6 rounded-full bg-[var(--cust-accent)] text-white flex items-center justify-center shadow-sm disabled:opacity-40 active:scale-95"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onAdd}
                disabled={blocked}
                className="inline-flex items-center gap-1 rounded-full bg-[var(--cust-accent)] hover:bg-[var(--cust-accent-hover)] text-white px-3.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-40 active:scale-95"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            ))}
        </div>
      </div>
    </article>
  );
}
