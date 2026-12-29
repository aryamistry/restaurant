import { getMascotNumber } from "./format";

export type MascotState =
  | "no_order"
  | "just_scanned"
  | "browsing"
  | "order_placed"
  | "preparing"
  | "ready"
  | "paid";

export interface MascotConfig {
  number: number;
  src: string;
  label: string;
  tintClass: string;
}

const MASCOT_PALETTE: Record<number, { label: string; tintClass: string }> = {
  1: { label: "Table Host #1", tintClass: "bg-orange-100 text-orange-700 border-orange-200" },
  2: { label: "Table Host #2", tintClass: "bg-amber-100 text-amber-700 border-amber-200" },
  3: { label: "Table Host #3", tintClass: "bg-rose-100 text-rose-700 border-rose-200" },
  4: { label: "Table Host #4", tintClass: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  5: { label: "Table Host #5", tintClass: "bg-sky-100 text-sky-700 border-sky-200" },
};

/**
 * Deterministic mapping: mascot number = ((table number - 1) mod 5) + 1.
 * Files live at public/mascots/mascot-01.png .. mascot-05.png.
 */
export function getMascotConfig(tableNumber: number): MascotConfig {
  const num = getMascotNumber(tableNumber);
  const padded = String(num).padStart(2, "0");
  const meta = MASCOT_PALETTE[num] ?? MASCOT_PALETTE[1];
  return {
    number: num,
    src: `/mascots/mascot-${padded}.png`,
    label: meta.label,
    tintClass: meta.tintClass,
  };
}
