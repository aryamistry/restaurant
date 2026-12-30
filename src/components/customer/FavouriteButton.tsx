"use client";

import { motion } from "framer-motion";
import { Heart } from "lucide-react";

export function FavouriteButton({
  name,
  active,
  onToggle,
  className = "",
}: {
  name: string;
  active: boolean;
  onToggle: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={active}
      aria-label={`Favourite ${name}`}
      className={`tb-icon-btn ${className}`}
    >
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/95">
        <motion.span
          key={String(active)}
          initial={active ? { scale: 0.4 } : false}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 520, damping: 14 }}
        >
          <Heart className={`h-[18px] w-[18px] ${active ? "fill-[#E5356F] text-[#E5356F]" : "text-[var(--ink)]"}`} />
        </motion.span>
      </span>
    </button>
  );
}
