"use client";

import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { Heart } from "lucide-react";
import { springPop } from "@/lib/customer/motion";

export interface FilterOption {
  id: string;
  label: string;
  count: number;
}

export function CategoryNavigation({
  options,
  active,
  onSelect,
}: {
  options: FilterOption[];
  active: string;
  onSelect: (id: string) => void;
}) {
  const rail = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = rail.current;
    const pill = el?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!el || !pill) return;
    el.scrollTo({ left: pill.offsetLeft - (el.clientWidth - pill.offsetWidth) / 2, behavior: "smooth" });
  }, [active]);

  return (
    <div ref={rail} role="group" aria-label="Filter the menu" className="tb-scroll-x relative flex gap-1.5 px-4 py-2 md:px-8">
      {options.map((o) => {
        const on = o.id === active;
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={on}
            onClick={() => onSelect(o.id)}
            className={`relative inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-4 text-sm font-bold transition-colors ${
              on ? "text-white" : "bg-white text-[var(--ink)] shadow-[inset_0_0_0_1.5px_var(--line)]"
            }`}
          >
            {on && (
              <motion.span layoutId="cat-pill" transition={springPop} className="absolute inset-0 rounded-full bg-[var(--ink)]" />
            )}
            {o.id === "favourites" && <Heart className="relative h-4 w-4" aria-hidden />}
            <span className="relative">{o.label}</span>
            <span className={`relative text-xs tabular-nums ${on ? "text-white/70" : "text-[var(--muted)]"}`}>{o.count}</span>
          </button>
        );
      })}
    </div>
  );
}
