import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getTableStatus } from "@/lib/format";
import { IST_TIMEZONE } from "@/lib/constants";

export const dynamic = "force-dynamic";

function getIstDayStartUtcIso(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";

  // Asia/Kolkata is fixed UTC+05:30 (no DST)
  return new Date(`${year}-${month}-${day}T00:00:00+05:30`).toISOString();
}

export interface DashboardData {
  todayPaidRevenuePaise: number;
  todayOrderCount: number;
  totalTables: number;
  occupiedTables: number;
  availableTables: number;
  pendingConfirmations: number;
  lowStockCount: number;
  popularDishes: { name: string; quantity: number }[];
  recentOrders: {
    id: string;
    tableNumber: number;
    status: string;
    totalPaise: number | null;
    invoiceNo: string | null;
    createdAt: string;
  }[];
}

export async function GET() {
  try {
    const auth = await requireAdminSession();
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const supabase = await createSupabaseServerClient();
    const todayStartIso = getIstDayStartUtcIso();

    const [
      tablesRes,
      activeOrdersRes,
      paidTodayRes,
      ordersTodayRes,
      pendingDevRes,
      recentOrdersRes,
      ingredientsRes,
      nonCancelledKotsRes,
    ] = await Promise.all([
      supabase.from("dining_tables").select("id"),
      supabase.from("orders").select("table_id, status").in("status", ["pending", "open", "billed"]),
      supabase
        .from("orders")
        .select("total_paise")
        .eq("status", "paid")
        .gte("paid_at", todayStartIso),
      supabase
        .from("orders")
        .select("id", { count: "exact", head: true })
        .gte("created_at", todayStartIso)
        .neq("status", "cancelled"),
      supabase
        .from("order_devices")
        .select("id, orders!inner(status)", { count: "exact", head: true })
        .eq("status", "pending")
        .in("orders.status", ["pending", "open"]),
      supabase
        .from("orders")
        .select("id, status, total_paise, invoice_no, created_at, dining_tables!inner(number)")
        .order("created_at", { ascending: false })
        .limit(6),
      supabase.from("ingredients").select("quantity, low_limit"),
      supabase.from("kots").select("id").neq("status", "cancelled").limit(500),
    ]);

    const totalTables = tablesRes.data?.length ?? 0;
    const occupiedTables = (activeOrdersRes.data ?? []).filter(
      (o) => getTableStatus(o.status) === "Occupied",
    ).length;

    const todayPaidRevenuePaise = (paidTodayRes.data ?? []).reduce(
      (sum, o) => sum + (o.total_paise ?? 0),
      0,
    );

    const lowStockCount = (ingredientsRes.data ?? []).filter(
      (i) => Number(i.quantity) <= Number(i.low_limit),
    ).length;

    // Popular dishes by quantity from non-cancelled KOTs
    const kotIds = (nonCancelledKotsRes.data ?? []).map((k) => k.id);
    const dishTotals = new Map<string, number>();
    if (kotIds.length > 0) {
      const { data: items } = await supabase
        .from("order_items")
        .select("name, quantity")
        .in("kot_id", kotIds);
      for (const it of items ?? []) {
        dishTotals.set(it.name, (dishTotals.get(it.name) ?? 0) + it.quantity);
      }
    }

    const popularDishes = Array.from(dishTotals.entries())
      .map(([name, quantity]) => ({ name, quantity }))
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5);

    const recentOrders = (recentOrdersRes.data ?? []).map((o) => {
      const rawTable = Array.isArray(o.dining_tables)
        ? o.dining_tables[0]
        : o.dining_tables;
      return {
        id: o.id,
        tableNumber: rawTable?.number ?? 0,
        status: o.status,
        totalPaise: o.total_paise,
        invoiceNo: o.invoice_no,
        createdAt: o.created_at,
      };
    });

    const payload: DashboardData = {
      todayPaidRevenuePaise,
      todayOrderCount: ordersTodayRes.count ?? 0,
      totalTables,
      occupiedTables,
      availableTables: Math.max(0, totalTables - occupiedTables),
      pendingConfirmations: pendingDevRes.count ?? 0,
      lowStockCount,
      popularDishes,
      recentOrders,
    };

    return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("GET /api/admin/dashboard error:", err);
    return NextResponse.json({ error: "Failed to load dashboard." }, { status: 500 });
  }
}
