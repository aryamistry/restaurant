"use client";

import { useState } from "react";
import type { Dish } from "@/lib/customer/recommend";

type ArtName = "skewer" | "bites" | "rolls" | "curry" | "flatbread" | "rice" | "glass" | "sweets" | "cloche";

function artFor({ item, kind }: Dish): ArtName {
  const n = item.name.toLowerCase();
  if (kind === "drink") return "glass";
  if (kind === "dessert") return "sweets";
  if (/tikka|kebab|tandoori|skewer/.test(n)) return "skewer";
  if (/roll|wrap/.test(n)) return "rolls";
  if (/rice|biryani|pulao/.test(n)) return "rice";
  if (/naan|roti|paratha|kulcha|bread/.test(n)) return "flatbread";
  if (kind === "main") return "curry";
  if (kind === "starter") return "bites";
  if (kind === "bread") return "flatbread";
  return "cloche";
}

const INK = "#151619";
const BOWL = "M14 54h92c0 25-18 42-46 42S14 79 14 54z";

/** Generic line art by dish type. It signals the type, not the exact plate. */
const ART: Record<ArtName, React.ReactNode> = {
  skewer: (
    <>
      <path d="M14 100 104 14" />
      <rect x="26" y="66" width="24" height="24" rx="7" fill="#F29A4A" transform="rotate(-44 38 78)" />
      <circle cx="56" cy="60" r="11" fill="#7CC46A" />
      <rect x="62" y="31" width="24" height="24" rx="7" fill="#F29A4A" transform="rotate(-44 74 43)" />
      <path d="M33 74l8 8M69 39l8 8M52 57l7 6" strokeWidth="3" />
    </>
  ),
  bites: (
    <>
      <circle cx="42" cy="48" r="15" fill="#FFC93F" />
      <circle cx="72" cy="42" r="16" fill="#FFB52E" />
      <circle cx="58" cy="30" r="12" fill="#FFD96B" />
      <path d={BOWL} fill="#fff" />
      <path d="M22 68h76" stroke="#F2689C" strokeWidth="6" />
      <path d="M38 45l5 4M70 36l6 3" strokeWidth="3" />
    </>
  ),
  rolls: (
    <>
      <rect x="14" y="34" width="76" height="24" rx="12" fill="#F2B25C" transform="rotate(-12 52 46)" />
      <rect x="24" y="60" width="80" height="25" rx="12" fill="#F7C67C" transform="rotate(-6 64 72)" />
      <ellipse cx="97" cy="69" rx="8" ry="12" fill="#A9DB92" transform="rotate(-6 97 69)" />
      <path d="M36 42l10-3M46 74l12-2M64 72l10-1" strokeWidth="3" />
    </>
  ),
  curry: (
    <>
      <path d="M44 28c-6-7 5-10 0-18M62 26c-6-7 5-10 0-18M80 28c-6-7 5-10 0-18" strokeWidth="3.500" />
      <ellipse cx="60" cy="53" rx="46" ry="14" fill="#EE7A38" />
      <path d="M38 53c10-7 22 5 34-2" stroke="#FFE3BF" strokeWidth="4" />
      <path d="M78 55c5-6 10-4 11-1-4 4-8 4-11 1z" fill="#7CC46A" strokeWidth="2.500" />
      <path d={BOWL} fill="#FFD34E" />
      <path d="M42 98h36" strokeWidth="6" />
    </>
  ),
  flatbread: (
    <>
      <path d="M22 74C12 48 34 18 62 18c22 0 44 14 42 36-2 25-26 44-48 44-16 0-28-8-34-24z" fill="#F8D79A" />
      <path d="M44 46c4-6 12-6 14 0M70 60c4-6 12-6 14 0M46 74c4-5 10-5 12 0M72 36c3-4 8-4 10 0" stroke="#B96F27" strokeWidth="4" />
    </>
  ),
  rice: (
    <>
      <path d="M22 54c2-24 18-36 38-36s36 12 38 36z" fill="#FFF6DC" />
      <path d="M44 38l7 4M64 30l-5 6M74 44l7-3M56 46l7 2M38 48l5-3" stroke="#E0A92F" strokeWidth="4" />
      <path d="M58 18c0-8 8-10 12-8 0 6-5 10-12 8z" fill="#7CC46A" strokeWidth="2.500" />
      <path d={BOWL} fill="#A9CFF7" />
      <path d="M42 98h36" strokeWidth="6" />
    </>
  ),
  glass: (
    <>
      <path d="M66 34 78 6h14" strokeWidth="5" />
      <path d="M32 30h56l-7 64c-1 6-4 8-9 8H48c-5 0-8-2-9-8z" fill="#fff" />
      <path d="M34.500 50h51l-5 43c-.6 4-3 6-7 6H47c-4 0-6-2-7-6z" fill="#FFC145" stroke="none" />
      <path d="M32 30h56l-7 64c-1 6-4 8-9 8H48c-5 0-8-2-9-8zM35 50c9 6 16-5 25 0s16 5 25 0" />
      <path d="M48 64v18" stroke="#fff" />
    </>
  ),
  sweets: (
    <>
      <circle cx="42" cy="50" r="19" fill="#B4602E" />
      <circle cx="78" cy="50" r="19" fill="#C97238" />
      <path d="M32 45c2-5 6-7 10-7M68 45c2-5 6-7 10-7" stroke="#F6C99B" />
      <path d="M14 62h92c-3 20-20 32-46 32S17 82 14 62z" fill="#FBCBDD" />
      <path d="M58 24c-6-6 0-13 5-8 5-5 11 2 5 8l-5 5z" fill="#F2689C" strokeWidth="2.500" />
    </>
  ),
  cloche: (
    <>
      <path d="M18 78c0-26 18-44 42-44s42 18 42 44z" fill="#fff" />
      <circle cx="60" cy="27" r="7" fill="#FFD34E" />
      <path d="M10 82h100" strokeWidth="8" />
      <path d="M36 66c2-10 8-16 16-18" stroke="#BDBDB6" />
    </>
  ),
};

export function FoodArt({ dish, className = "" }: { dish: Dish; className?: string }) {
  return (
    <svg viewBox="0 0 120 110" aria-hidden className={className} fill="none" stroke={INK} strokeWidth="4.500" strokeLinecap="round" strokeLinejoin="round">
      {ART[artFor(dish)]}
    </svg>
  );
}

const WASH: Record<Dish["kind"], string> = {
  starter: "var(--peach)",
  main: "var(--yellow-soft)",
  bread: "var(--blue)",
  drink: "var(--green)",
  dessert: "var(--pink)",
  other: "var(--purple)",
};

/** Real photo when the menu has one, branded illustration otherwise. */
export function DishImage({
  dish,
  className = "",
  eager = false,
}: {
  dish: Dish;
  className?: string;
  eager?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const { item } = dish;

  if (item.image_url && !failed) {
    return (
      <div className={`relative overflow-hidden ${className}`}>
        {!loaded && <span aria-hidden className="tb-shimmer absolute inset-0" />}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={(el) => {
            if (el?.complete && el.naturalWidth > 0) setLoaded(true);
          }}
          src={item.image_url}
          alt={item.name}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className="relative h-full w-full object-cover"
        />
      </div>
    );
  }
  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden ${className}`}
      style={{ background: WASH[dish.kind] }}
    >
      <span aria-hidden className="absolute -bottom-[30%] h-[80%] w-[86%] rounded-[50%] bg-white/45" />
      <FoodArt dish={dish} className="relative h-[66%] w-[66%]" />
    </div>
  );
}
