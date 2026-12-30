import { getMascotNumber } from "./format";

/** Visual states. Order-related ones are derived from real backend statuses. */
export type MascotState =
  | "welcome"
  | "idle"
  | "browsing"
  | "recommending"
  | "thinking"
  | "excited"
  | "added_to_cart"
  | "empty_cart"
  | "order_placed"
  | "accepted"
  | "preparing"
  | "ready"
  | "served"
  | "billed"
  | "paid"
  | "error";

export type MascotEffect = "sparkle" | "crown" | "heart" | "impact" | "pixel";

export interface MascotTheme {
  /** Pale background wash */
  soft: string;
  /** Mid pastel used for shapes behind the mascot */
  mid: string;
  /** Saturated accent for decoration (not for text) */
  accent: string;
  /** Dark accent that is readable as text on white and on `soft` */
  deep: string;
}

export interface MascotConfig {
  number: number;
  name: string;
  src: string;
  label: string;
  tagline: string;
  theme: MascotTheme;
  effect: MascotEffect;
  /** Idle loop personality: travel in px, tilt in degrees, seconds per cycle */
  idle: { y: number; x: number; rotate: number; duration: number };
  /** CSS class for the entrance on the welcome screen (see customer.css) */
  entranceClass: string;
  /** background-position that centres the face inside a round avatar */
  facePosition: string;
}

const MASCOTS: Record<number, Omit<MascotConfig, "number" | "src">> = {
  1: {
    name: "Minty",
    label: "Minty, a green mascot in sunglasses lounging on a beanbag",
    tagline: "chief of chill",
    theme: { soft: "#E6F6DF", mid: "#C3E8B4", accent: "#7CC832", deep: "#22612F" },
    effect: "sparkle",
    idle: { y: 3, x: 3, rotate: 1, duration: 5 },
    entranceClass: "tb-enter-drift",
    facePosition: "76% 10%",
  },
  2: {
    name: "Vibo",
    label: "Vibo, a purple mascot with a cap and headphones",
    tagline: "keeper of the vibe",
    theme: { soft: "#F0E7FD", mid: "#DAC6F8", accent: "#8B45E0", deep: "#5B21A6" },
    effect: "crown",
    idle: { y: 5, x: 0, rotate: 2, duration: 3 },
    entranceClass: "tb-enter-bounce",
    facePosition: "56% 14%",
  },
  3: {
    name: "Berry",
    label: "Berry, a pink mascot with cat headphones and a strawberry drink",
    tagline: "dessert believer",
    theme: { soft: "#FDE8F0", mid: "#FBCBDD", accent: "#F2689C", deep: "#A3245A" },
    effect: "heart",
    idle: { y: 4, x: 0, rotate: 1, duration: 3.6 },
    entranceClass: "tb-enter-soft",
    facePosition: "50% 10%",
  },
  4: {
    name: "Sunny",
    label: "Sunny, a yellow mascot in a black hoodie holding bubble tea",
    tagline: "bold bites only",
    theme: { soft: "#FFF3CF", mid: "#FFDF87", accent: "#FDB515", deep: "#7F4E00" },
    effect: "impact",
    idle: { y: 3, x: 0, rotate: 2.5, duration: 3.8 },
    entranceClass: "tb-enter-pop",
    facePosition: "56% 6%",
  },
  5: {
    name: "Pixel",
    label: "Pixel, a blue gaming mascot with headphones and a handheld console",
    tagline: "player one, always",
    theme: { soft: "#E0F1FF", mid: "#B8DDFC", accent: "#18AEEB", deep: "#10518F" },
    effect: "pixel",
    idle: { y: 4, x: 0, rotate: 0, duration: 3.2 },
    entranceClass: "tb-enter-pixel",
    facePosition: "48% 14%",
  },
};

/**
 * Deterministic mapping: mascot number = ((table number - 1) mod 5) + 1,
 * so a table always keeps the same buddy.
 */
export function getMascotConfig(tableNumber: number): MascotConfig {
  const num = getMascotNumber(tableNumber);
  const padded = String(num).padStart(2, "0");
  return {
    ...(MASCOTS[num] ?? MASCOTS[1]),
    number: num,
    src: `/mascots/mascot-${padded}.webp`,
  };
}
