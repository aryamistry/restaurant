import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession, requireRole } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getTableStatus } from "@/lib/format";
import type { OrderStatus, TableStatus } from "@/types/database";

export const dynamic = "force-dynamic";

export interface AdminTableView {
  id: string;
  number: number;
  qrToken: string;
  status: TableStatus;
  activeOrder: {
    id: string;
    status: OrderStatus;
    kotCount: number;
    createdAt: string;
    invoiceNo: string | null;
    totalPaise: number | null;
  } | null;
  pendingConfirmations: {
    deviceId: string;
    requestedAt: string;
    heldKots: {
      id: string;
      kotNo: number;
      items: { id: string; name: string; quantity: number; note: string }[];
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

    const [tablesRes, activeOrdersRes] = await Promise.all([
      supabase.from("dining_tables").select("*").order("number", { ascending: true }),
      supabase
        .from("orders")
        .select("id, table_id, status, created_at, invoice_no, total_paise")
        .in("status", ["pending", "open", "billed"]),
    ]);

    if (tablesRes.error) {
      return NextResponse.json({ error: "Failed to load tables." }, { status: 500 });
    }
    if (activeOrdersRes.error) {
      return NextResponse.json({ error: "Failed to load active orders." }, { status: 500 });
    }

    const activeOrders = activeOrdersRes.data ?? [];
    const orderIds = activeOrders.map((o) => o.id);

    const kotsByOrder = new Map<string, number>();
    const pendingByOrder = new Map<string, AdminTableView["pendingConfirmations"]>();

    if (orderIds.length > 0) {
      const [kotsRes, devicesRes] = await Promise.all([
        supabase
          .from("kots")
          .select("id, order_id, device_id, kot_no, status")
          .in("order_id", orderIds)
          .order("kot_no", { ascending: true }),
        supabase
          .from("order_devices")
          .select("id, order_id, created_at")
          .in("order_id", orderIds)
          .eq("status", "pending")
          .order("created_at", { ascending: true }),
      ]);

      if (kotsRes.error) {
        console.error("GET /api/admin/tables kots error:", kotsRes.error);
        return NextResponse.json({ error: "Failed to load table KOTs." }, { status: 500 });
      }
      if (devicesRes.error) {
        console.error("GET /api/admin/tables devices error:", devicesRes.error);
        return NextResponse.json(
          { error: "Failed to load pending confirmations." },
          { status: 500 },
        );
      }

      const allKots = kotsRes.data ?? [];
      for (const k of allKots) {
        if (k.status !== "cancelled") {
          kotsByOrder.set(k.order_id, (kotsByOrder.get(k.order_id) ?? 0) + 1);
        }
      }

      const heldKotIds = allKots.filter((k) => k.status === "held").map((k) => k.id);
      const itemsByKot = new Map<
        string,
        { id: string; name: string; quantity: number; note: string }[]
      >();
      if (heldKotIds.length > 0) {
        const { data: items } = await supabase
          .from("order_items")
          .select("id, kot_id, name, quantity, note")
          .in("kot_id", heldKotIds);
        for (const it of items ?? []) {
          const list = itemsByKot.get(it.kot_id) ?? [];
          list.push({ id: it.id, name: it.name, quantity: it.quantity, note: it.note });
          itemsByKot.set(it.kot_id, list);
        }
      }

      for (const dev of devicesRes.data ?? []) {
        const heldKots = allKots
          .filter((k) => k.device_id === dev.id && k.status === "held")
          .map((k) => ({
            id: k.id,
            kotNo: k.kot_no,
            items: itemsByKot.get(k.id) ?? [],
          }));
        const list = pendingByOrder.get(dev.order_id) ?? [];
        list.push({
          deviceId: dev.id,
          requestedAt: dev.created_at,
          heldKots,
        });
        pendingByOrder.set(dev.order_id, list);
      }
    }

    const activeByTable = new Map(activeOrders.map((o) => [o.table_id, o]));

    const tables: AdminTableView[] = (tablesRes.data ?? []).map((t) => {
      const ord = activeByTable.get(t.id) ?? null;
      return {
        id: t.id,
        number: t.number,
        qrToken: t.qr_token,
        status: getTableStatus(ord?.status ?? null),
        activeOrder: ord
          ? {
              id: ord.id,
              status: ord.status as OrderStatus,
              kotCount: kotsByOrder.get(ord.id) ?? 0,
              createdAt: ord.created_at,
              invoiceNo: ord.invoice_no,
              totalPaise: ord.total_paise,
            }
          : null,
        pendingConfirmations: ord ? (pendingByOrder.get(ord.id) ?? []) : [],
      };
    });

    return NextResponse.json({ tables }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("GET /api/admin/tables error:", err);
    return NextResponse.json({ error: "Failed to load tables." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdminSession();
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }

    const number =
      body && typeof body === "object"
        ? (body as Record<string, unknown>).number
        : undefined;

    if (
      typeof number !== "number" ||
      !Number.isInteger(number) ||
      number < 1 ||
      number > 999
    ) {
      return NextResponse.json(
        { error: "Table number must be a whole number between 1 and 999." },
        { status: 400 },
      );
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("dining_tables")
      .insert({ number })
      .select("id, number, qr_token")
      .single();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json(
          { error: `Table ${number} already exists.` },
          { status: 409 },
        );
      }
      console.error("POST /api/admin/tables error:", error);
      return NextResponse.json({ error: "Could not create table." }, { status: 500 });
    }

    return NextResponse.json({ table: data }, { status: 201 });
  } catch (err) {
    console.error("POST /api/admin/tables error:", err);
    return NextResponse.json({ error: "Could not create table." }, { status: 500 });
  }
}
