import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requirePageRole } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validation";
import { getGstLabel, RESTAURANT_DEMO_INFO } from "@/lib/constants";
import { formatIstDateTime, formatPaise } from "@/lib/format";
import { InvoicePrintButton } from "@/components/admin/InvoicePrintButton";

export const dynamic = "force-dynamic";

export default async function InvoicePage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  await requirePageRole("/admin/billing", "admin", "waiter");
  if (!isUuid(orderId)) notFound();

  const supabase = await createSupabaseServerClient();
  const { data: order } = await supabase
    .from("orders")
    .select("*, dining_tables!inner(number)")
    .eq("id", orderId)
    .in("status", ["billed", "paid"])
    .maybeSingle();

  if (!order) notFound();

  const { data: servedKots } = await supabase
    .from("kots")
    .select("id")
    .eq("order_id", order.id)
    .eq("status", "served");

  const kotIds = (servedKots ?? []).map((k) => k.id);
  const items =
    kotIds.length > 0
      ? (
          await supabase
            .from("order_items")
            .select("id, name, price_paise, quantity")
            .in("kot_id", kotIds)
            .order("id", { ascending: true })
        ).data ?? []
      : [];

  // Aggregate identical dish+price lines cleanly for the printed invoice
  const grouped = new Map<
    string,
    { name: string; pricePaise: number; quantity: number }
  >();
  for (const it of items) {
    const key = `${it.name}::${it.price_paise}`;
    const existing = grouped.get(key);
    if (existing) {
      existing.quantity += it.quantity;
    } else {
      grouped.set(key, {
        name: it.name,
        pricePaise: it.price_paise,
        quantity: it.quantity,
      });
    }
  }

  const rawTable = Array.isArray(order.dining_tables)
    ? order.dining_tables[0]
    : order.dining_tables;
  const gst = getGstLabel();

  return (
    <div className="space-y-4">
      <div className="no-print flex items-center justify-between gap-3">
        <Link
          href="/admin/billing"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Billing
        </Link>
        <InvoicePrintButton />
      </div>

      <article className="max-w-lg mx-auto bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5 print:border-0 print:shadow-none print:p-0">
        <div className="text-center border-b border-dashed border-slate-300 pb-4 space-y-1">
          <div className="text-xs font-semibold uppercase tracking-wider text-amber-700 bg-amber-50 border border-amber-200 rounded-full inline-block px-2.5 py-0.5 mb-1">
            Demo Placeholder Details
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            {RESTAURANT_DEMO_INFO.name}
          </h1>
          <p className="text-xs text-slate-600">{RESTAURANT_DEMO_INFO.address}</p>
          <p className="text-xs text-slate-600">
            Phone: {RESTAURANT_DEMO_INFO.phone} · GSTIN: {RESTAURANT_DEMO_INFO.gstin}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs text-slate-700 border-b border-dashed border-slate-300 pb-4">
          <div>
            <span className="text-slate-500">Invoice No:</span>{" "}
            <strong className="text-slate-900">{order.invoice_no}</strong>
          </div>
          <div className="text-right">
            <span className="text-slate-500">Table:</span>{" "}
            <strong className="text-slate-900">
              Table {String(rawTable?.number ?? 0).padStart(2, "0")}
            </strong>
          </div>
          <div>
            <span className="text-slate-500">Date (IST):</span>{" "}
            {formatIstDateTime(order.billed_at)}
          </div>
          <div className="text-right">
            <span className="text-slate-500">Status:</span>{" "}
            <strong className="uppercase text-slate-900">{order.status}</strong>
          </div>
        </div>

        <table className="w-full text-xs">
          <thead className="border-b border-slate-200 text-slate-500">
            <tr>
              <th className="py-2 text-left font-medium">Item</th>
              <th className="py-2 text-center font-medium">Qty</th>
              <th className="py-2 text-right font-medium">Rate</th>
              <th className="py-2 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {Array.from(grouped.values()).map((line) => (
              <tr key={`${line.name}-${line.pricePaise}`}>
                <td className="py-2 font-medium text-slate-900">{line.name}</td>
                <td className="py-2 text-center text-slate-700">{line.quantity}</td>
                <td className="py-2 text-right text-slate-700">
                  {formatPaise(line.pricePaise)}
                </td>
                <td className="py-2 text-right font-medium text-slate-900">
                  {formatPaise(line.pricePaise * line.quantity)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="border-t border-dashed border-slate-300 pt-3 space-y-1.5 text-xs">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span>{formatPaise(order.subtotal_paise)}</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>CGST ({gst.halfPercent})</span>
            <span>{formatPaise(order.cgst_paise)}</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>SGST ({gst.halfPercent})</span>
            <span>{formatPaise(order.sgst_paise)}</span>
          </div>
          <div className="flex justify-between text-base font-bold text-slate-900 pt-2 border-t border-slate-200">
            <span>Grand Total</span>
            <span>{formatPaise(order.total_paise)}</span>
          </div>
          {order.payment_method && (
            <div className="flex justify-between text-emerald-800 pt-1">
              <span>Payment Method</span>
              <span className="font-semibold uppercase">{order.payment_method}</span>
            </div>
          )}
        </div>

        <p className="text-center text-[11px] text-slate-500 pt-3 border-t border-dashed border-slate-300">
          Thank you for dining with us! (Demo tax invoice — not valid for tax filing)
        </p>
      </article>
    </div>
  );
}
