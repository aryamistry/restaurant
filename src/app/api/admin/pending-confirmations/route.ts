import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export interface PendingConfirmationView {
  deviceId: string;
  orderId: string;
  orderStatus: string;
  tableNumber: number;
  requestedAt: string;
  heldKots: {
    id: string;
    kotNo: number;
    createdAt: string;
    items: {
      id: string;
      name: string;
      quantity: number;
      note: string;
    }[];
  }[];
}

export async function GET() {
  try {
    const auth = await requireRole("admin", "waiter");
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const supabase = await createSupabaseServerClient();
    const { data: devices, error: devErr } = await supabase
      .from("order_devices")
      .select(
        "id, order_id, created_at, orders!inner(status, dining_tables!inner(number))",
      )
      .eq("status", "pending")
      .in("orders.status", ["pending", "open"])
      .order("created_at", { ascending: true });

    if (devErr) {
      console.error("GET /api/admin/pending-confirmations error:", devErr);
      return NextResponse.json({ error: "Failed to load confirmations." }, { status: 500 });
    }

    if (!devices || devices.length === 0) {
      return NextResponse.json(
        { pending: [] },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    const deviceIds = devices.map((d) => d.id);
    const { data: kots, error: kotErr } = await supabase
      .from("kots")
      .select("id, device_id, kot_no, created_at")
      .in("device_id", deviceIds)
      .eq("status", "held")
      .order("kot_no", { ascending: true });

    if (kotErr) {
      return NextResponse.json({ error: "Failed to load held KOTs." }, { status: 500 });
    }

    const kotIds = (kots ?? []).map((k) => k.id);
    const itemsByKot = new Map<
      string,
      { id: string; name: string; quantity: number; note: string }[]
    >();

    if (kotIds.length > 0) {
      const { data: items, error: itemsErr } = await supabase
        .from("order_items")
        .select("id, kot_id, name, quantity, note")
        .in("kot_id", kotIds);
      if (itemsErr) {
        return NextResponse.json({ error: "Failed to load held items." }, { status: 500 });
      }
      for (const row of items ?? []) {
        const arr = itemsByKot.get(row.kot_id) ?? [];
        arr.push({ id: row.id, name: row.name, quantity: row.quantity, note: row.note });
        itemsByKot.set(row.kot_id, arr);
      }
    }

    const kotsByDevice = new Map<string, PendingConfirmationView["heldKots"]>();
    for (const k of kots ?? []) {
      const arr = kotsByDevice.get(k.device_id) ?? [];
      arr.push({
        id: k.id,
        kotNo: k.kot_no,
        createdAt: k.created_at,
        items: itemsByKot.get(k.id) ?? [],
      });
      kotsByDevice.set(k.device_id, arr);
    }

    const pending: PendingConfirmationView[] = devices.map((d) => {
      const rawOrder = Array.isArray(d.orders) ? d.orders[0] : d.orders;
      const rawTable = rawOrder
        ? Array.isArray(rawOrder.dining_tables)
          ? rawOrder.dining_tables[0]
          : rawOrder.dining_tables
        : null;
      return {
        deviceId: d.id,
        orderId: d.order_id,
        orderStatus: rawOrder?.status ?? "pending",
        tableNumber: rawTable?.number ?? 0,
        requestedAt: d.created_at,
        heldKots: kotsByDevice.get(d.id) ?? [],
      };
    });

    return NextResponse.json({ pending }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("GET /api/admin/pending-confirmations error:", err);
    return NextResponse.json({ error: "Failed to load confirmations." }, { status: 500 });
  }
}
