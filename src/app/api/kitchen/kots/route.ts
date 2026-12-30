import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { KotStatus } from "@/types/database";

export const dynamic = "force-dynamic";

export interface KitchenKotItem {
  id: string;
  name: string;
  quantity: number;
  note: string;
}

export interface KitchenKotView {
  id: string;
  orderId: string;
  kotNo: number;
  status: KotStatus;
  tableNumber: number;
  createdAt: string;
  acceptedAt: string | null;
  items: KitchenKotItem[];
}

export async function GET() {
  try {
    const auth = await requireRole("admin", "kitchen");
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const supabase = await createSupabaseServerClient();

    const { data: kots, error: kotErr } = await supabase
      .from("kots")
      .select(
        "id, order_id, kot_no, status, created_at, accepted_at, orders!inner(table_id, dining_tables!inner(number))",
      )
      .in("status", ["new", "accepted", "preparing", "ready"])
      .order("created_at", { ascending: true });

    if (kotErr) {
      console.error("GET /api/kitchen/kots query error:", kotErr);
      return NextResponse.json({ error: "Failed to load KOTs." }, { status: 500 });
    }

    if (!kots || kots.length === 0) {
      return NextResponse.json({ kots: [] }, { headers: { "Cache-Control": "no-store" } });
    }

    const kotIds = kots.map((k) => k.id);
    const { data: items, error: itemsErr } = await supabase
      .from("order_items")
      .select("id, kot_id, name, quantity, note")
      .in("kot_id", kotIds)
      .order("id", { ascending: true });

    if (itemsErr) {
      console.error("GET /api/kitchen/kots items error:", itemsErr);
      return NextResponse.json({ error: "Failed to load KOT items." }, { status: 500 });
    }

    const itemsByKot = new Map<string, KitchenKotItem[]>();
    for (const row of items ?? []) {
      const list = itemsByKot.get(row.kot_id) ?? [];
      list.push({
        id: row.id,
        name: row.name,
        quantity: row.quantity,
        note: row.note,
      });
      itemsByKot.set(row.kot_id, list);
    }

    const formatted: KitchenKotView[] = kots.map((k) => {
      const rawOrder = Array.isArray(k.orders) ? k.orders[0] : k.orders;
      const rawTable = rawOrder
        ? Array.isArray(rawOrder.dining_tables)
          ? rawOrder.dining_tables[0]
          : rawOrder.dining_tables
        : null;
      return {
        id: k.id,
        orderId: k.order_id,
        kotNo: k.kot_no,
        status: k.status as KotStatus,
        tableNumber: rawTable?.number ?? 0,
        createdAt: k.created_at,
        acceptedAt: k.accepted_at,
        items: itemsByKot.get(k.id) ?? [],
      };
    });

    return NextResponse.json(
      { kots: formatted },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("GET /api/kitchen/kots error:", err);
    return NextResponse.json({ error: "Failed to load KOTs." }, { status: 500 });
  }
}
