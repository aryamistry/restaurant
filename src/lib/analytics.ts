import { createSupabaseServerClient } from "./supabase/server";

export interface StockInsightRow {
  ingredientId: string;
  name: string;
  unit: string;
  quantity: number;
  lowLimit: number;
  avgDailyUse: number;
  daysLeft: number | null;
  reorderQty: number;
  usesSampleData: boolean;
  isLow: boolean;
}

export interface AnalyticsResponse {
  coverDays: number;
  sales: {
    totalRevenuePaise: number;
    paidOrderCount: number;
    avgOrderValuePaise: number;
    byMethod: { cashPaise: number; upiPaise: number; cashCount: number; upiCount: number };
    daily: { date: string; revenuePaise: number; orderCount: number }[];
  };
  peakHours: { hour: number; label: string; kotCount: number }[];
  stockInsights: StockInsightRow[];
  hasSampleData: boolean;
}

export async function computeStockInsights(
  coverDays: number,
): Promise<{ insights: StockInsightRow[]; hasSampleData: boolean }> {
  const supabase = await createSupabaseServerClient();
  const sevenDaysAgoIso = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const [ingRes, movRes] = await Promise.all([
    supabase.from("ingredients").select("*").order("name", { ascending: true }),
    supabase
      .from("stock_movements")
      .select("ingredient_id, change, is_sample, created_at")
      .lt("change", 0)
      .gte("created_at", sevenDaysAgoIso),
  ]);

  if (ingRes.error) throw ingRes.error;
  if (movRes.error) throw movRes.error;

  const usageByIng = new Map<string, number>();
  const sampleByIng = new Map<string, boolean>();
  let anySample = false;

  for (const m of movRes.data ?? []) {
    const used = Math.abs(Number(m.change));
    usageByIng.set(m.ingredient_id, (usageByIng.get(m.ingredient_id) ?? 0) + used);
    if (m.is_sample) {
      sampleByIng.set(m.ingredient_id, true);
      anySample = true;
    }
  }

  const insights: StockInsightRow[] = (ingRes.data ?? []).map((ing) => {
    const qty = Number(ing.quantity);
    const lowLimit = Number(ing.low_limit);
    const total7d = usageByIng.get(ing.id) ?? 0;
    const avgDailyUse = total7d / 7;
    const daysLeft = avgDailyUse > 0 ? Math.max(0, qty / avgDailyUse) : null;
    // A gram or millilitre is the third decimal once an ingredient is in Kg or L.
    const large = ing.unit === "Kg" || ing.unit === "L";
    const reorderQty =
      avgDailyUse > 0 ? Math.max(0, avgDailyUse * coverDays - qty) : 0;

    return {
      ingredientId: ing.id,
      name: ing.name,
      unit: ing.unit,
      quantity: Number(qty.toFixed(large ? 3 : 2)),
      lowLimit: Number(lowLimit.toFixed(large ? 3 : 2)),
      avgDailyUse: Number(avgDailyUse.toFixed(large ? 3 : 2)),
      daysLeft: daysLeft !== null ? Number(daysLeft.toFixed(1)) : null,
      reorderQty: Number(reorderQty.toFixed(large ? 3 : 1)),
      usesSampleData: sampleByIng.get(ing.id) === true,
      isLow: qty <= lowLimit,
    };
  });

  insights.sort((a, b) => {
    if (a.daysLeft === null && b.daysLeft === null) return a.name.localeCompare(b.name);
    if (a.daysLeft === null) return 1;
    if (b.daysLeft === null) return -1;
    return a.daysLeft - b.daysLeft;
  });

  return { insights, hasSampleData: anySample };
}
