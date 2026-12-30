import type { Category, MenuItem } from "@/types/database";

/** What a dish is, inferred only from its own name and its category's name. */
export type DishKind = "starter" | "main" | "bread" | "drink" | "dessert" | "other";

const DRINK =
  /\b(lassi|juice|soda|shake|milkshake|tea|chai|coffee|latte|mojito|lemonade|cola|smoothie|buttermilk|chaas|mocktail|cooler|sharbat|water)\b/i;
const DESSERT =
  /\b(jamun|kheer|halwa|ice cream|kulfi|cake|brownie|rasmalai|rasgulla|pudding|jalebi|sundae|cheesecake|pastry|tiramisu|phirni)\b/i;

export function getDishKind(item: MenuItem, categoryName: string): DishKind {
  if (DRINK.test(item.name)) return "drink";
  if (DESSERT.test(item.name)) return "dessert";
  const cat = categoryName.toLowerCase();
  const drinkCat = /drink|beverage/.test(cat);
  const dessertCat = /dessert|sweet/.test(cat);
  if (drinkCat && dessertCat) return "other";
  if (drinkCat) return "drink";
  if (dessertCat) return "dessert";
  if (/\b(biryani|thali)\b/i.test(item.name) || /main|curr|entr/.test(cat)) return "main";
  if (/starter|snack|appeti|bite|side|small/.test(cat)) return "starter";
  if (/bread|rice|roti|naan/.test(cat)) return "bread";
  return "other";
}

export interface Dish {
  item: MenuItem;
  kind: DishKind;
  categoryName: string;
}

export function toDishes(items: MenuItem[], categories: Category[]): Dish[] {
  const names = new Map(categories.map((c) => [c.id, c.name]));
  return items
    .filter((i) => !i.archived)
    .map((item) => {
      const categoryName = names.get(item.category_id) ?? "Menu";
      return { item, categoryName, kind: getDishKind(item, categoryName) };
    });
}

export const isOrderable = (d: Dish) => d.item.available && !d.item.archived;

export type Intent = "hungry" | "quick" | "sweet" | "refreshing" | "picks";

const INTENT_KIND: Record<Exclude<Intent, "picks">, DishKind> = {
  hungry: "main",
  quick: "starter",
  sweet: "dessert",
  refreshing: "drink",
};

/** Deterministic rotation: every table gets its own stable, varied picks. */
export function getPicks(dishes: Dish[], specialIds: string[], tableNumber: number): Dish[] {
  const open = dishes.filter(isOrderable);
  const curated = specialIds
    .map((id) => open.find((d) => d.item.id === id))
    .filter((d): d is Dish => Boolean(d));
  if (curated.length > 0) return curated;

  const byCategory = new Map<string, Dish[]>();
  for (const d of open) {
    byCategory.set(d.categoryName, [...(byCategory.get(d.categoryName) ?? []), d]);
  }
  const groups = [...byCategory.values()];
  const longest = Math.max(0, ...groups.map((g) => g.length));
  const picks: Dish[] = [];
  for (let round = 0; round < longest; round++) {
    for (const g of groups) {
      if (round < g.length) picks.push(g[(round + tableNumber) % g.length]);
    }
  }
  return picks;
}

export function matchIntent(
  dishes: Dish[],
  intent: Intent,
  specialIds: string[],
  tableNumber: number,
): Dish[] {
  if (intent === "picks") return getPicks(dishes, specialIds, tableNumber);
  const matches = dishes.filter((d) => isOrderable(d) && d.kind === INTENT_KIND[intent]);
  if (matches.length === 0) return matches;
  const start = tableNumber % matches.length;
  return [...matches.slice(start), ...matches.slice(0, start)];
}

/** Budget caps (in paise) taken from the real prices of the matching dishes. */
export function getBudgetCaps(dishes: Dish[]): number[] {
  const prices = [...new Set(dishes.map((d) => d.item.price_paise))].sort((a, b) => a - b);
  if (prices.length < 2) return [];
  const roundUp = (p: number) => Math.ceil(p / 5000) * 5000;
  const max = prices[prices.length - 1];
  const caps = [
    roundUp(prices[Math.floor((prices.length - 1) / 3)]),
    roundUp(prices[Math.floor(((prices.length - 1) * 2) / 3)]),
  ];
  return [...new Set(caps)].filter((c) => c < max);
}

export function pickRandom(dishes: Dish[], excludeId: string | null): Dish | null {
  const open = dishes.filter(isOrderable);
  const pool = open.length > 1 ? open.filter((d) => d.item.id !== excludeId) : open;
  return pool[Math.floor(Math.random() * pool.length)] ?? null;
}

export interface MealSlot {
  key: "main" | "drink" | "finish";
  label: string;
  options: Dish[];
}

/** One main, one drink, and a dessert (or a side when there is no dessert). */
export function getMealSlots(dishes: Dish[]): MealSlot[] {
  const open = dishes.filter(isOrderable);
  const of = (...kinds: DishKind[]) => open.filter((d) => kinds.includes(d.kind));
  const dessert = of("dessert");
  const slots: MealSlot[] = [
    { key: "main", label: "Main", options: of("main") },
    { key: "drink", label: "Drink", options: of("drink") },
    dessert.length > 0
      ? { key: "finish", label: "Dessert", options: dessert }
      : { key: "finish", label: "Side", options: of("starter", "bread") },
  ];
  const filled = slots.filter((s) => s.options.length > 0);
  return filled.length >= 2 && filled[0].key === "main" ? filled : [];
}

/** Dishes of a kind the cart is still missing. */
export function getPairings(dishes: Dish[], cartIds: Set<string>, limit = 3): Dish[] {
  const inCart = new Set(dishes.filter((d) => cartIds.has(d.item.id)).map((d) => d.kind));
  if (inCart.size === 0) return [];
  const wanted: DishKind[] = inCart.has("main")
    ? ["bread", "drink", "dessert"]
    : ["drink", "main", "dessert"];
  return wanted
    .filter((k) => !inCart.has(k))
    .map((k) => dishes.find((d) => d.kind === k && isOrderable(d)))
    .filter((d): d is Dish => Boolean(d))
    .slice(0, limit);
}
