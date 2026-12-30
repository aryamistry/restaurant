import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { KotStatus, OrderStatus, PaymentMethod } from "@/types/database";

export const dynamic = "force-dynamic";

export interface AdminOrderKotView {
  id: string;
  kotNo: number;
  status: KotStatus;
  createdAt: string;
  acceptedAt: string | null;
  items: {
    id: string;
    name: string;
    pricePaise: number;
    quantity: number;
    note: string;
  }[];
}

export interface AdminOrderView {
  id: string;
  tableId: string;
  tableNumber: number;
  status: OrderStatus;
  invoiceNo: string | null;
  subtotalPaise: number | null;
  cgstPaise: number | null;
  sgstPaise: number | null;
  totalPaise: number | null;
  paymentMethod: PaymentMethod | null;
  createdAt: string;
  billedAt: string | null;
  paidAt: string | null;
  kots: AdminOrderKotView[];
  canGenerateBill: boolean;
  servedSubtotalPaise: number;
}

const VALID_STATUSES = new Set(["pending", "open", "billed", "paid", "cancelled"]);

export async function GET(req: NextRequest) {
  try {
    const auth = await requireRole("admin", "waiter");
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const statusParam = req.nextUrl.searchParams.get("status");
    const supabase = await createSupabaseServerClient();

    let query = supabase
      .from("orders")
      .select("*, dining_tables!inner(number)")
      .order("created_at", { ascending: false })
      .limit(100);

    if (statusParam && VALID_STATUSES.has(statusParam)) {
      query = query.eq("status", statusParam);
    }

    const { data: orders, error: ordErr } = await query;
    if (ordErr) {
      console.error("GET /api/admin/orders error:", ordErr);
      return NextResponse.json({ error: "Failed to load orders." }, { status: 500 });
    }

    if (!orders || orders.length === 0) {
      return NextResponse.json({ orders: [] }, { headers: { "Cache-Control": "no-store" } });
    }

    const orderIds = orders.map((o) => o.id);
    const { data: kots, error: kotErr } = await supabase
      .from("kots")
      .select("id, order_id, kot_no, status, created_at, accepted_at")
      .in("order_id", orderIds)
      .order("kot_no", { ascending: true });

    if (kotErr) {
      return NextResponse.json({ error: "Failed to load KOTs." }, { status: 500 });
    }

    const kotIds = (kots ?? []).map((k) => k.id);
    const itemsByKot = new Map<string, AdminOrderKotView["items"]>();

    if (kotIds.length > 0) {
      const { data: items, error: itemErr } = await supabase
        .from("order_items")
        .select("id, kot_id, name, price_paise, quantity, note")
        .in("kot_id", kotIds)
        .order("id", { ascending: true });

      if (itemErr) {
        return NextResponse.json({ error: "Failed to load order items." }, { status: 500 });
      }
      for (const it of items ?? []) {
        const list = itemsByKot.get(it.kot_id) ?? [];
        list.push({
          id: it.id,
          name: it.name,
          pricePaise: it.price_paise,
          quantity: it.quantity,
          note: it.note,
        });
        itemsByKot.set(it.kot_id, list);
      }
    }

    const kotsByOrder = new Map<string, AdminOrderKotView[]>();
    for (const k of kots ?? []) {
      const list = kotsByOrder.get(k.order_id) ?? [];
      list.push({
        id: k.id,
        kotNo: k.kot_no,
        status: k.status as KotStatus,
        createdAt: k.created_at,
        acceptedAt: k.accepted_at,
        items: itemsByKot.get(k.id) ?? [],
      });
      kotsByOrder.set(k.order_id, list);
    }

    const formatted: AdminOrderView[] = orders.map((o) => {
      const rawTable = Array.isArray(o.dining_tables)
        ? o.dining_tables[0]
        : o.dining_tables;
      const orderKots = kotsByOrder.get(o.id) ?? [];
      const servedKots = orderKots.filter((k) => k.status === "served");
      const allDone = orderKots.every(
        (k) => k.status === "served" || k.status === "cancelled",
      );
      const servedSubtotalPaise = servedKots.reduce(
        (sum, k) => sum + k.items.reduce((s, it) => s + it.pricePaise * it.quantity, 0),
        0,
      );

      return {
        id: o.id,
        tableId: o.table_id,
        tableNumber: rawTable?.number ?? 0,
        status: o.status as OrderStatus,
        invoiceNo: o.invoice_no,
        subtotalPaise: o.subtotal_paise,
        cgstPaise: o.cgst_paise,
        sgstPaise: o.sgst_paise,
        totalPaise: o.total_paise,
        paymentMethod: o.payment_method as PaymentMethod | null,
        createdAt: o.created_at,
        billedAt: o.billed_at,
        paidAt: o.paid_at,
        kots: orderKots,
        canGenerateBill: o.status === "open" && allDone && servedKots.length > 0,
        servedSubtotalPaise,
      };
    });

    return NextResponse.json(
      { orders: formatted },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("GET /api/admin/orders error:", err);
    return NextResponse.json({ error: "Failed to load orders." }, { status: 500 });
  }
}
