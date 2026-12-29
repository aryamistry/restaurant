import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { IST_TIMEZONE } from "@/lib/constants";
import { computeStockInsights, type AnalyticsResponse } from "@/lib/analytics";

export const dynamic = "force-dynamic";

function toIstDateKey(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

function toIstHour(iso: string): number {
  const formatted = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST_TIMEZONE,
    hour: "2-digit",
    hour12: false,
  }).format(new Date(iso));
  const h = Number.parseInt(formatted, 10);
  return Number.isFinite(h) ? h % 24 : 0;
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdminSession();
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const coverParam = Number(req.nextUrl.searchParams.get("coverDays") ?? "7");
    const coverDays =
      Number.isFinite(coverParam) && coverParam >= 1 && coverParam <= 30
        ? Math.round(coverParam)
        : 7;

    const supabase = await createSupabaseServerClient();
    const thirtyDaysAgoIso = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

    const [paidRes, kotsRes, stockResult] = await Promise.all([
      supabase
        .from("orders")
        .select("total_paise, payment_method, paid_at")
        .eq("status", "paid")
        .gte("paid_at", thirtyDaysAgoIso)
        .order("paid_at", { ascending: false }),
      supabase
        .from("kots")
        .select("created_at")
        .neq("status", "cancelled")
        .gte("created_at", thirtyDaysAgoIso),
      computeStockInsights(coverDays),
    ]);

    if (paidRes.error || kotsRes.error) {
      return NextResponse.json({ error: "Failed to load analytics." }, { status: 500 });
    }

    const paidOrders = paidRes.data ?? [];
    let totalRevenuePaise = 0;
    let cashPaise = 0;
    let upiPaise = 0;
    let cashCount = 0;
    let upiCount = 0;
    const dailyMap = new Map<string, { revenuePaise: number; orderCount: number }>();

    for (const o of paidOrders) {
      const total = o.total_paise ?? 0;
      totalRevenuePaise += total;
      if (o.payment_method === "cash") {
        cashPaise += total;
        cashCount += 1;
      } else if (o.payment_method === "upi") {
        upiPaise += total;
        upiCount += 1;
      }
      if (o.paid_at) {
        const key = toIstDateKey(o.paid_at);
        const cur = dailyMap.get(key) ?? { revenuePaise: 0, orderCount: 0 };
        cur.revenuePaise += total;
        cur.orderCount += 1;
        dailyMap.set(key, cur);
      }
    }

    const daily = Array.from(dailyMap.entries())
      .map(([date, stats]) => ({ date, ...stats }))
      .sort((a, b) => b.date.localeCompare(a.date));

    const hourCounts = new Array<number>(24).fill(0);
    for (const k of kotsRes.data ?? []) {
      const h = toIstHour(k.created_at);
      hourCounts[h] += 1;
    }

    const peakHours = hourCounts.map((kotCount, hour) => ({
      hour,
      label: `${String(hour).padStart(2, "0")}:00`,
      kotCount,
    }));

    const payload: AnalyticsResponse = {
      coverDays,
      sales: {
        totalRevenuePaise,
        paidOrderCount: paidOrders.length,
        avgOrderValuePaise:
          paidOrders.length > 0 ? Math.round(totalRevenuePaise / paidOrders.length) : 0,
        byMethod: { cashPaise, upiPaise, cashCount, upiCount },
        daily,
      },
      peakHours,
      stockInsights: stockResult.insights,
      hasSampleData: stockResult.hasSampleData,
    };

    return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("GET /api/admin/analytics error:", err);
    return NextResponse.json({ error: "Failed to load analytics." }, { status: 500 });
  }
}
