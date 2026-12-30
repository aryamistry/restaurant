"use client";

import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, ArrowRight, Loader2, Plus, Trash2 } from "lucide-react";
import { MAX_NOTE_LENGTH } from "@/lib/constants";
import { formatPaise } from "@/lib/format";
import type { MenuItem } from "@/types/database";
import type { MascotConfig } from "@/lib/mascots";
import { firstLine } from "@/lib/customer/dialogue";
import type { Dish } from "@/lib/customer/recommend";
import { CustomerEmptyState } from "./CustomerEmptyState";
import { DishImage } from "./FoodArt";
import { Mascot } from "./Mascot";
import { MascotSpeechBubble } from "./MascotSpeechBubble";
import { QuantityStepper } from "./QuantityStepper";
import { Sheet } from "./Sheet";

export interface CartEntry {
  item: MenuItem;
  quantity: number;
  note: string;
}

export function CartDrawer({
  open,
  mascot,
  tableNumber,
  entries,
  dishById,
  pairings,
  submitting,
  canSubmit,
  error,
  gstTotalPercent,
  onClose,
  onUpdateQty,
  onUpdateNote,
  onRemove,
  onAddPairing,
  onHelp,
  onSubmit,
}: {
  open: boolean;
  mascot: MascotConfig;
  tableNumber: number;
  entries: CartEntry[];
  dishById: Map<string, Dish>;
  pairings: Dish[];
  submitting: boolean;
  canSubmit: boolean;
  error: string | null;
  gstTotalPercent: string;
  onClose: () => void;
  onUpdateQty: (menuItemId: string, delta: number) => void;
  onUpdateNote: (menuItemId: string, note: string) => void;
  onRemove: (menuItemId: string) => void;
  onAddPairing: (dish: Dish) => void;
  onHelp: () => void;
  onSubmit: () => void;
}) {
  const subtotalPaise = entries.reduce((sum, e) => sum + e.item.price_paise * e.quantity, 0);
  const empty = entries.length === 0;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      label="Your cart"
      footer={
        empty ? undefined : (
          <>
            {error && (
              <div role="alert" className="mb-3 flex items-start gap-2 rounded-[18px] bg-[#FDE7E7] px-4 py-3 text-sm font-semibold text-[#8C1D1D]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span>{error}</span>
              </div>
            )}
            <div className="flex items-end justify-between gap-3">
              <span>
                <span className="block text-base font-extrabold tracking-tight">Subtotal</span>
                <span className="text-xs text-[var(--muted)]">GST {gstTotalPercent} is added on the final bill</span>
              </span>
              <span className="text-2xl font-extrabold tabular-nums tracking-tight">{formatPaise(subtotalPaise)}</span>
            </div>
            <button type="button" disabled={submitting || !canSubmit} onClick={onSubmit} aria-busy={submitting} className="tb-btn tb-btn-dark mt-3 min-h-[56px] w-full text-base">
              {submitting ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Sending your order...
                </>
              ) : (
                <>
                  Place order <ArrowRight className="h-5 w-5" aria-hidden />
                </>
              )}
            </button>
          </>
        )
      }
    >
      <div className="px-5 pb-6 pt-6">
        <h2 className="tb-display pr-14 text-[2rem]">Your cart</h2>

        {empty ? (
          <CustomerEmptyState
            tableNumber={tableNumber}
            line={firstLine(mascot.number, "empty_cart")}
            title="Nothing in here yet"
            description="Add a few dishes and they will wait for you right here."
            action={
              <>
                <button type="button" onClick={onClose} className="tb-btn tb-btn-dark">Browse the menu</button>
                <button type="button" onClick={onHelp} className="tb-btn tb-btn-light">Help me choose</button>
              </>
            }
          />
        ) : (
          <>
            <div className="mt-2 flex items-end gap-3">
              <Mascot tableNumber={tableNumber} state={error ? "error" : "idle"} decorative className="w-[76px]" />
              <MascotSpeechBubble text={firstLine(mascot.number, error ? "error" : "cart")} className="mb-5 min-w-0" />
            </div>

            <ul className="mt-4">
              <AnimatePresence initial={false}>
                {entries.map(({ item, quantity, note }) => {
                  const dish = dishById.get(item.id);
                  return (
                    <motion.li
                      key={item.id}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.24 }}
                      className="overflow-hidden border-b border-[var(--line)] last:border-0"
                    >
                      <div className="py-4">
                        <div className="flex gap-3">
                          {dish && <DishImage dish={dish} className="h-[72px] w-[72px] shrink-0 rounded-[20px]" />}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-base font-extrabold leading-tight tracking-tight">{item.name}</span>
                              <span className="font-extrabold tabular-nums">{formatPaise(item.price_paise * quantity)}</span>
                            </div>
                            {dish && !dish.item.available && (
                              <p className="mt-1 text-[13px] font-bold text-[#8C1D1D]">Just sold out. Please remove it.</p>
                            )}
                            <div className="mt-2 flex items-center justify-between">
                              <QuantityStepper
                                name={item.name}
                                quantity={quantity}
                                disabled={submitting}
                                onChange={(d) => onUpdateQty(item.id, d)}
                                className="w-[116px]"
                              />
                              <button
                                type="button"
                                onClick={() => onRemove(item.id)}
                                disabled={submitting}
                                aria-label={`Remove ${item.name} from cart`}
                                className="tb-icon-btn text-[var(--muted)] hover:bg-[#F4F3EE]"
                              >
                                <Trash2 className="h-[18px] w-[18px]" />
                              </button>
                            </div>
                          </div>
                        </div>
                        <input
                          type="text"
                          value={note}
                          maxLength={MAX_NOTE_LENGTH}
                          disabled={submitting}
                          onChange={(e) => onUpdateNote(item.id, e.target.value)}
                          aria-label={`Note for ${item.name}`}
                          placeholder="Add a note, like less spicy"
                          className="mt-3 h-11 w-full rounded-full bg-[#F4F3EE] px-4 text-base placeholder:text-[#6B6C72]"
                        />
                        {note.length > MAX_NOTE_LENGTH - 40 && (
                          <p className="mt-1 text-right text-xs text-[var(--muted)]">
                            {note.length}/{MAX_NOTE_LENGTH}
                          </p>
                        )}
                      </div>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>

            {pairings.length > 0 && !submitting && (
              <section className="mt-3 rounded-[26px] bg-[var(--m-soft)] p-4">
                <h3 className="text-base font-extrabold tracking-tight">Pairs well with</h3>
                <ul className="mt-3 space-y-2">
                  {pairings.map((d) => (
                    <li key={d.item.id} className="flex items-center gap-3">
                      <DishImage dish={d} className="h-12 w-12 shrink-0 rounded-2xl" />
                      <span className="min-w-0 flex-1 leading-tight">
                        <span className="block truncate text-sm font-bold">{d.item.name}</span>
                        <span className="text-[13px] font-semibold text-[var(--m-deep)]">{formatPaise(d.item.price_paise)}</span>
                      </span>
                      <button type="button" disabled={!canSubmit} onClick={() => onAddPairing(d)} aria-label={`Add ${d.item.name}`} className="tb-btn tb-btn-sm bg-white">
                        <Plus className="h-4 w-4" aria-hidden /> Add
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    </Sheet>
  );
}
