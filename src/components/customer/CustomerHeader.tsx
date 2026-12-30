"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Search, ShoppingBag, UtensilsCrossed, X } from "lucide-react";
import type { MascotConfig } from "@/lib/mascots";
import { RESTAURANT_DISPLAY_NAME } from "@/lib/customer/config";
import { springPop, tap } from "@/lib/customer/motion";
import { MascotAvatar } from "./Mascot";

export function CustomerHeader({
  mascot,
  tableNumber,
  compact,
  showAvatar,
  cartCount,
  searchOpen,
  onBuddy,
  onSearch,
  onCart,
  view,
  onView,
  hasOrder,
}: {
  mascot: MascotConfig;
  tableNumber: number;
  compact: boolean;
  /** Only while no larger copy of the mascot is on screen */
  showAvatar: boolean;
  cartCount: number;
  searchOpen: boolean;
  onBuddy: () => void;
  onSearch: () => void;
  onCart: () => void;
  view: "menu" | "tracker";
  onView: (v: "menu" | "tracker") => void;
  hasOrder: boolean;
}) {
  const padded = String(tableNumber).padStart(2, "0");
  return (
    <header
      className={`sticky top-0 z-30 bg-[var(--paper)]/95 backdrop-blur-sm transition-shadow ${
        compact ? "shadow-[0_1px_0_var(--line)]" : ""
      }`}
    >
      <div
        className={`mx-auto flex max-w-6xl items-center gap-1.5 px-4 transition-[height] duration-200 md:px-8 ${
          compact ? "h-14" : "h-[68px]"
        }`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          {showAvatar ? (
            <button type="button" onClick={onBuddy} aria-label={`Ask ${mascot.name} for help`} className="tb-icon-btn">
              <MascotAvatar mascot={mascot} className="h-10 w-10" />
            </button>
          ) : (
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-[var(--ink)] text-white">
              <UtensilsCrossed className="h-[18px] w-[18px]" aria-hidden />
            </span>
          )}
          <span className="min-w-0">
            <span className="block truncate text-[15px] font-extrabold leading-tight tracking-tight">
              {RESTAURANT_DISPLAY_NAME}
            </span>
            <span className="block truncate text-xs font-semibold text-[var(--m-deep)]">
              Table {padded} with {mascot.name}
            </span>
          </span>
        </div>

        {hasOrder && (
          <nav aria-label="Views" className="mx-2 hidden rounded-full bg-[#F1F0EA] p-1 md:flex">
            <ViewTabs view={view} onView={onView} id="desk" />
          </nav>
        )}

        <button
          type="button"
          onClick={onSearch}
          aria-label={searchOpen ? "Close search" : "Search dishes"}
          aria-expanded={searchOpen}
          className="tb-icon-btn hover:bg-[#F1F0EA]"
        >
          {searchOpen ? <X className="h-5 w-5" /> : <Search className="h-5 w-5" />}
        </button>
        <motion.button
          type="button"
          whileTap={tap}
          onClick={onCart}
          aria-label={`Open cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}`}
          className="tb-icon-btn relative hover:bg-[#F1F0EA]"
        >
          <ShoppingBag className="h-5 w-5" />
          <AnimatePresence>
            {cartCount > 0 && (
              <motion.span
                key={cartCount}
                initial={{ scale: 0.4 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0 }}
                transition={springPop}
                className="absolute right-0 top-0 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--yellow)] px-1 text-[11px] font-extrabold tabular-nums ring-2 ring-[var(--paper)]"
              >
                {cartCount}
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>
      </div>

      {hasOrder && (
        <nav aria-label="Views" className="px-4 pb-2.5 md:hidden">
          <div className="flex rounded-full bg-[#F1F0EA] p-1">
            <ViewTabs view={view} onView={onView} id="mob" />
          </div>
        </nav>
      )}
    </header>
  );
}

function ViewTabs({
  view,
  onView,
  id,
}: {
  view: "menu" | "tracker";
  onView: (v: "menu" | "tracker") => void;
  id: string;
}) {
  return (
    <>
      {(
        [
          ["menu", "Menu"],
          ["tracker", "My order"],
        ] as const
      ).map(([key, label]) => (
        <button
          key={key}
          type="button"
          aria-current={view === key ? "page" : undefined}
          onClick={() => onView(key)}
          className={`relative h-11 flex-1 rounded-full px-5 text-sm font-bold transition-colors md:h-10 ${
            view === key ? "text-white" : "text-[var(--muted)]"
          }`}
        >
          {view === key && (
            <motion.span layoutId={`view-${id}`} transition={springPop} className="absolute inset-0 rounded-full bg-[var(--ink)]" />
          )}
          <span className="relative whitespace-nowrap">{label}</span>
        </button>
      ))}
    </>
  );
}
