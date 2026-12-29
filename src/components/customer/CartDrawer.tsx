"use client";

import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, Loader2, Minus, Plus, Trash2, X } from "lucide-react";
import { MAX_ITEM_QTY, MAX_NOTE_LENGTH } from "@/lib/constants";
import { formatPaise } from "@/lib/format";
import type { MenuItem } from "@/types/database";

export interface CartEntry {
  item: MenuItem;
  quantity: number;
  note: string;
}

export function CartDrawer({
  open,
  entries,
  submitting,
  error,
  gstTotalPercent,
  onClose,
  onUpdateQty,
  onUpdateNote,
  onRemove,
  onSubmit,
}: {
  open: boolean;
  entries: CartEntry[];
  submitting: boolean;
  error: string | null;
  gstTotalPercent: string;
  onClose: () => void;
  onUpdateQty: (menuItemId: string, delta: number) => void;
  onUpdateNote: (menuItemId: string, note: string) => void;
  onRemove: (menuItemId: string) => void;
  onSubmit: () => void;
}) {
  const subtotalPaise = entries.reduce(
    (sum, e) => sum + e.item.price_paise * e.quantity,
    0,
  );

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Your cart"
        >
          <motion.button
            type="button"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            aria-label="Close cart backdrop"
            onClick={onClose}
            className="absolute inset-0 bg-black/40 cursor-default"
          />
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 360, damping: 36 }}
            className="relative z-10 w-full max-w-lg max-h-[88vh] flex flex-col rounded-t-3xl bg-[var(--cust-bg)] border-t border-[var(--cust-border)] shadow-xl"
          >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--cust-border)]">
          <div>
            <h2 className="text-lg font-semibold text-[var(--cust-text)]">Your Order</h2>
            <p className="text-xs text-[var(--cust-muted)]">
              Review items and add cooking notes before sending
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            className="h-8 w-8 rounded-full bg-white border border-[var(--cust-border)] flex items-center justify-center text-[var(--cust-text)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {entries.length === 0 ? (
            <p className="text-sm text-[var(--cust-muted)] text-center py-8">
              Your cart is empty. Add dishes from the menu to place an order.
            </p>
          ) : (
            entries.map(({ item, quantity, note }) => (
              <div
                key={item.id}
                className="rounded-2xl bg-[var(--cust-surface)] border border-[var(--cust-border)] p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-[var(--cust-text)]">
                      {item.name}
                    </div>
                    <div className="text-xs text-[var(--cust-muted)]">
                      {formatPaise(item.price_paise)} each · Line{" "}
                      {formatPaise(item.price_paise * quantity)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--cust-border)] bg-[var(--cust-bg)] px-1 py-0.5">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, -1)}
                        disabled={submitting}
                        aria-label={`Decrease quantity of ${item.name}`}
                        className="h-6 w-6 rounded-full bg-white flex items-center justify-center text-[var(--cust-text)] disabled:opacity-40"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="min-w-[1.25rem] text-center text-sm font-semibold">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, 1)}
                        disabled={submitting || quantity >= MAX_ITEM_QTY}
                        aria-label={`Increase quantity of ${item.name}`}
                        className="h-6 w-6 rounded-full bg-[var(--cust-accent)] text-white flex items-center justify-center disabled:opacity-40"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemove(item.id)}
                      disabled={submitting}
                      aria-label={`Remove ${item.name}`}
                      className="p-1.5 text-[var(--cust-muted)] hover:text-red-700 disabled:opacity-40"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <input
                    type="text"
                    value={note}
                    maxLength={MAX_NOTE_LENGTH}
                    disabled={submitting}
                    onChange={(e) => onUpdateNote(item.id, e.target.value)}
                    placeholder="Add note (e.g. less spicy, no onion)"
                    className="w-full rounded-xl border border-[var(--cust-border)] bg-[var(--cust-bg)] px-3 py-2 text-xs text-[var(--cust-text)] placeholder:text-[var(--cust-muted)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--cust-accent)]/30"
                  />
                  <div className="mt-0.5 text-right text-[10px] text-[var(--cust-muted)]">
                    {note.length}/{MAX_NOTE_LENGTH}
                  </div>
                </div>
              </div>
            ))
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-900">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>

        <div className="border-t border-[var(--cust-border)] bg-[var(--cust-surface)] px-5 py-4 space-y-3 rounded-t-2xl">
          <div className="flex items-center justify-between text-sm">
            <span className="text-[var(--cust-muted)]">
              Subtotal (GST {gstTotalPercent} added on final bill)
            </span>
            <span className="font-semibold text-[var(--cust-text)]">
              {formatPaise(subtotalPaise)}
            </span>
          </div>

          <button
            type="button"
            disabled={entries.length === 0 || submitting}
            onClick={onSubmit}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--cust-accent)] hover:bg-[var(--cust-accent-hover)] text-white py-3.5 text-sm font-semibold transition-colors disabled:opacity-50"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Sending order...
              </>
            ) : (
              `Place Order · ${formatPaise(subtotalPaise)}`
            )}
          </button>
          </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
