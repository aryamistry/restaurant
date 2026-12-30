/** The only units an ingredient can use. The database CHECK allows the same four. */
export const INGREDIENT_UNITS = ["Kg", "g", "L", "ml"] as const;

export type IngredientUnit = (typeof INGREDIENT_UNITS)[number];

export const INVALID_UNIT_MESSAGE = `Unit must be one of: ${INGREDIENT_UNITS.join(", ")}.`;

export function isIngredientUnit(value: unknown): value is IngredientUnit {
  return INGREDIENT_UNITS.some((unit) => unit === value);
}

const BASE: Record<IngredientUnit, { kind: "weight" | "volume"; size: number }> = {
  Kg: { kind: "weight", size: 1000 },
  g: { kind: "weight", size: 1 },
  L: { kind: "volume", size: 1000 },
  ml: { kind: "volume", size: 1 },
};

/** Returns null between weight and volume, which cannot be converted. */
export function convertAmount(
  amount: number,
  from: IngredientUnit,
  to: IngredientUnit,
): number | null {
  if (BASE[from].kind !== BASE[to].kind) return null;
  // Six decimals keeps every converted 3-decimal amount exact.
  return Number(((amount * BASE[from].size) / BASE[to].size).toFixed(6));
}
