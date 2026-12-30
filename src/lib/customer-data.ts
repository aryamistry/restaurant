import { createSupabaseAdminClient } from "./supabase/admin";
import { PAID_ACCESS_WINDOW_MINUTES } from "./constants";
import type {
  Category,
  DeviceStatus,
  KotStatus,
  MenuItem,
  OrderStatus,
  PaymentMethod,
} from "@/types/database";

export interface CustomerKotView {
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

export interface CustomerOrderStatusResponse {
  state: "no_order" | "pending" | "rejected" | "active" | "paid";
  tableNumber: number;
  deviceStatus: DeviceStatus | null;
  /** This link was replaced after payment: show the receipt and nothing else */
  receiptOnly?: boolean;
  order: {
    id: string;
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
    kots: CustomerKotView[];
  } | null;
}

export async function getTableAndMenuByQr(qrToken: string): Promise<{
  table: { id: string; number: number; qr_token: string };
  categories: Category[];
  items: MenuItem[];
} | null> {
  const admin = createSupabaseAdminClient();

  const { data: table, error: tableErr } = await admin
    .from("dining_tables")
    .select("id, number, qr_token")
    .eq("qr_token", qrToken)
    .maybeSingle();

  if (tableErr) throw tableErr;
  if (!table) return null;

  const [catRes, itemRes] = await Promise.all([
    admin.from("categories").select("*").order("sort_order", { ascending: true }).order("name"),
    admin
      .from("menu_items")
      .select("*")
      .eq("archived", false)
      .order("name", { ascending: true }),
  ]);

  if (catRes.error) throw catRes.error;
  if (itemRes.error) throw itemRes.error;

  return {
    table,
    categories: (catRes.data ?? []) as Category[],
    items: (itemRes.data ?? []) as MenuItem[],
  };
}

async function fetchKotsWithItems(
  orderId: string,
  onlyDeviceId?: string,
): Promise<CustomerKotView[]> {
  const admin = createSupabaseAdminClient();

  let kotQuery = admin
    .from("kots")
    .select("id, kot_no, status, created_at, accepted_at")
    .eq("order_id", orderId)
    .order("kot_no", { ascending: true });

  if (onlyDeviceId) {
    kotQuery = kotQuery.eq("device_id", onlyDeviceId);
  }

  const { data: kots, error: kotErr } = await kotQuery;
  if (kotErr) throw kotErr;
  if (!kots || kots.length === 0) return [];

  const kotIds = kots.map((k) => k.id);
  const { data: items, error: itemsErr } = await admin
    .from("order_items")
    .select("id, kot_id, name, price_paise, quantity, note")
    .in("kot_id", kotIds)
    .order("id", { ascending: true });

  if (itemsErr) throw itemsErr;

  const itemsByKot = new Map<string, CustomerKotView["items"]>();
  for (const row of items ?? []) {
    const arr = itemsByKot.get(row.kot_id) ?? [];
    arr.push({
      id: row.id,
      name: row.name,
      pricePaise: row.price_paise,
      quantity: row.quantity,
      note: row.note,
    });
    itemsByKot.set(row.kot_id, arr);
  }

  return kots.map((k) => ({
    id: k.id,
    kotNo: k.kot_no,
    status: k.status as KotStatus,
    createdAt: k.created_at,
    acceptedAt: k.accepted_at,
    items: itemsByKot.get(k.id) ?? [],
  }));
}

/**
 * A paid table gets a new QR link. On the old one, a device confirmed on that
 * order can still see its receipt for a short while; everyone else gets null.
 */
async function getClosedLinkReceipt(
  qrToken: string,
  tokenHash: string | null,
): Promise<CustomerOrderStatusResponse | null> {
  if (!tokenHash) return null;
  const admin = createSupabaseAdminClient();

  const { data: order, error: orderErr } = await admin
    .from("orders")
    .select("*, dining_tables!inner(number)")
    .eq("closed_qr_token", qrToken)
    .eq("status", "paid")
    .gte("paid_at", paidAccessCutoffIso())
    .maybeSingle();

  if (orderErr) throw orderErr;
  if (!order) return null;

  const { data: device, error: devErr } = await admin
    .from("order_devices")
    .select("id")
    .eq("order_id", order.id)
    .eq("token_hash", tokenHash)
    .eq("status", "confirmed")
    .maybeSingle();

  if (devErr) throw devErr;
  if (!device) return null;

  const table = Array.isArray(order.dining_tables)
    ? order.dining_tables[0]
    : order.dining_tables;

  return {
    state: "paid",
    tableNumber: table?.number ?? 0,
    deviceStatus: "confirmed",
    receiptOnly: true,
    order: {
      id: order.id,
      status: "paid",
      invoiceNo: order.invoice_no,
      subtotalPaise: order.subtotal_paise,
      cgstPaise: order.cgst_paise,
      sgstPaise: order.sgst_paise,
      totalPaise: order.total_paise,
      paymentMethod: order.payment_method as PaymentMethod | null,
      createdAt: order.created_at,
      billedAt: order.billed_at,
      paidAt: order.paid_at,
      kots: await fetchKotsWithItems(order.id),
    },
  };
}

function paidAccessCutoffIso(): string {
  return new Date(Date.now() - PAID_ACCESS_WINDOW_MINUTES * 60 * 1000).toISOString();
}

/**
 * Returns ONLY the order data the caller's device token is authorized to see.
 * Unconfirmed devices never see other devices' KOTs or the table's full order.
 */
export async function getCustomerOrderStatus(
  qrToken: string,
  tokenHash: string | null,
): Promise<CustomerOrderStatusResponse | null> {
  const admin = createSupabaseAdminClient();

  const { data: table, error: tableErr } = await admin
    .from("dining_tables")
    .select("id, number")
    .eq("qr_token", qrToken)
    .maybeSingle();

  if (tableErr) throw tableErr;
  if (!table) return getClosedLinkReceipt(qrToken, tokenHash);

  if (!tokenHash) {
    return {
      state: "no_order",
      tableNumber: table.number,
      deviceStatus: null,
      order: null,
    };
  }

  // 1. Check active order on this table
  const { data: activeOrder, error: activeErr } = await admin
    .from("orders")
    .select("*")
    .eq("table_id", table.id)
    .in("status", ["pending", "open", "billed"])
    .maybeSingle();

  if (activeErr) throw activeErr;

  if (activeOrder) {
    const { data: device, error: devErr } = await admin
      .from("order_devices")
      .select("id, status")
      .eq("order_id", activeOrder.id)
      .eq("token_hash", tokenHash)
      .maybeSingle();

    if (devErr) throw devErr;

    if (device) {
      if (device.status === "confirmed") {
        const kots = await fetchKotsWithItems(activeOrder.id);
        return {
          state: "active",
          tableNumber: table.number,
          deviceStatus: "confirmed",
          order: {
            id: activeOrder.id,
            status: activeOrder.status as OrderStatus,
            invoiceNo: activeOrder.invoice_no,
            subtotalPaise: activeOrder.subtotal_paise,
            cgstPaise: activeOrder.cgst_paise,
            sgstPaise: activeOrder.sgst_paise,
            totalPaise: activeOrder.total_paise,
            paymentMethod: activeOrder.payment_method as PaymentMethod | null,
            createdAt: activeOrder.created_at,
            billedAt: activeOrder.billed_at,
            paidAt: activeOrder.paid_at,
            kots,
          },
        };
      }

      if (device.status === "pending") {
        // Only return THIS device's own held KOT(s) — never the table order!
        const ownKots = await fetchKotsWithItems(activeOrder.id, device.id);
        return {
          state: "pending",
          tableNumber: table.number,
          deviceStatus: "pending",
          order: {
            id: activeOrder.id,
            status: "pending",
            invoiceNo: null,
            subtotalPaise: null,
            cgstPaise: null,
            sgstPaise: null,
            totalPaise: null,
            paymentMethod: null,
            createdAt: activeOrder.created_at,
            billedAt: null,
            paidAt: null,
            kots: ownKots,
          },
        };
      }

      if (device.status === "rejected") {
        return {
          state: "rejected",
          tableNumber: table.number,
          deviceStatus: "rejected",
          order: null,
        };
      }
    }
  }

  // 2. Check recently paid order (within 30 minutes) confirmed for THIS device
  const { data: recentPaid, error: paidErr } = await admin
    .from("order_devices")
    .select(
      "status, orders!inner(id, table_id, status, invoice_no, subtotal_paise, cgst_paise, sgst_paise, total_paise, payment_method, created_at, billed_at, paid_at)",
    )
    .eq("token_hash", tokenHash)
    .eq("status", "confirmed")
    .eq("orders.table_id", table.id)
    .eq("orders.status", "paid")
    .gte("orders.paid_at", paidAccessCutoffIso())
    .order("created_at", { ascending: false })
    .limit(1);

  if (paidErr) throw paidErr;

  if (recentPaid && recentPaid.length > 0) {
    const rawOrder = recentPaid[0].orders;
    const paidOrder = Array.isArray(rawOrder) ? rawOrder[0] : rawOrder;
    if (paidOrder) {
      const kots = await fetchKotsWithItems(paidOrder.id);
      return {
        state: "paid",
        tableNumber: table.number,
        deviceStatus: "confirmed",
        order: {
          id: paidOrder.id,
          status: "paid",
          invoiceNo: paidOrder.invoice_no,
          subtotalPaise: paidOrder.subtotal_paise,
          cgstPaise: paidOrder.cgst_paise,
          sgstPaise: paidOrder.sgst_paise,
          totalPaise: paidOrder.total_paise,
          paymentMethod: paidOrder.payment_method as PaymentMethod | null,
          createdAt: paidOrder.created_at,
          billedAt: paidOrder.billed_at,
          paidAt: paidOrder.paid_at,
          kots,
        },
      };
    }
  }

  return {
    state: "no_order",
    tableNumber: table.number,
    deviceStatus: null,
    order: null,
  };
}
