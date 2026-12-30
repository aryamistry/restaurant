"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Printer,
  Receipt,
  RefreshCw,
} from "lucide-react";
import type { AdminOrderView } from "@/app/api/admin/orders/route";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { formatIstDateTime, formatPaise } from "@/lib/format";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { LoadingState } from "@/components/shared/LoadingState";
import { EmptyState } from "@/components/shared/EmptyState";
import { ConfirmationDialog } from "@/components/shared/ConfirmationDialog";
import { TableQrModal } from "./TableQrModal";

export function BillingClient({
  gstTotalPercent,
  gstHalfPercent,
}: {
  gstTotalPercent: string;
  gstHalfPercent: string;
}) {
  const [orders, setOrders] = useState<AdminOrderView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [payMethods, setPayMethods] = useState<Record<string, "cash" | "upi">>({});
  const [confirmPay, setConfirmPay] = useState<{
    orderId: string;
    tableNumber: number;
    invoiceNo: string | null;
    totalPaise: number | null;
    method: "cash" | "upi";
  } | null>(null);
  const [newQrTableId, setNewQrTableId] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/orders", { cache: "no-store" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setError(err.error || "Failed to load billing queue.");
        return;
      }
      const data = await res.json();
      setOrders(data.orders ?? []);
      setError(null);
    } catch {
      setError("Network error while loading orders.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel("admin-billing-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () =>
        void loadOrders(),
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "kots" }, () =>
        void loadOrders(),
      )
      .subscribe();

    const poll = setInterval(() => void loadOrders(), 5000);
    return () => {
      clearInterval(poll);
      void supabase.removeChannel(channel);
    };
  }, [loadOrders]);

  const handleGenerateBill = async (orderId: string) => {
    setBusyOrderId(orderId);
    setError(null);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/bill`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not generate bill.");
      }
      await loadOrders();
    } catch {
      setError("Network error while generating bill.");
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleConfirmPay = async () => {
    if (!confirmPay) return;
    setBusyOrderId(confirmPay.orderId);
    setError(null);
    try {
      const res = await fetch(`/api/admin/orders/${confirmPay.orderId}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentMethod: confirmPay.method }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not mark order paid.");
      } else {
        // Paying gave the table a new link, so staff need the new code now.
        setNewQrTableId(data.table_id ?? null);
      }
      setConfirmPay(null);
      await loadOrders();
    } catch {
      setError("Network error while marking order paid.");
    } finally {
      setBusyOrderId(null);
    }
  };

  const readyToBill = orders.filter((o) => o.canGenerateBill);
  const awaitingPayment = orders.filter((o) => o.status === "billed");
  const paidOrders = orders.filter((o) => o.status === "paid").slice(0, 20);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Billing</h1>
          <p className="text-xs text-[var(--admin-muted)] mt-0.5">
            GST {gstTotalPercent} ({gstHalfPercent} CGST + {gstHalfPercent} SGST) · Manual
            Cash / UPI marking
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadOrders()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--admin-border)] bg-white px-3 py-2 text-xs font-medium hover:bg-slate-50"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <LoadingState label="Loading billing queue..." />
      ) : (
        <>
          {/* Ready to bill */}
          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-800">
              Ready to Bill ({readyToBill.length})
            </h2>
            {readyToBill.length === 0 ? (
              <EmptyState
                title="No orders ready to bill"
                description="An order appears here once every KOT is served or cancelled, with at least one served."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {readyToBill.map((order) => (
                  <article
                    key={order.id}
                    className="rounded-2xl bg-white border border-[var(--admin-border)] p-5 shadow-sm space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-slate-900">
                          Table {String(order.tableNumber).padStart(2, "0")}
                        </h3>
                        <p className="text-xs text-[var(--admin-muted)]">
                          #{order.id.slice(0, 8).toUpperCase()} ·{" "}
                          {formatIstDateTime(order.createdAt)}
                        </p>
                      </div>
                      <StatusBadge status="open" labelOverride="Ready to bill" />
                    </div>

                    <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex items-center justify-between text-sm">
                      <span className="text-slate-600">Served subtotal (excl. GST)</span>
                      <span className="font-semibold text-slate-900">
                        {formatPaise(order.servedSubtotalPaise)}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={busyOrderId === order.id}
                      onClick={() => void handleGenerateBill(order.id)}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--admin-accent)] hover:bg-[var(--admin-accent-hover)] text-white py-2.5 text-sm font-semibold disabled:opacity-50"
                    >
                      {busyOrderId === order.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Receipt className="w-4 h-4" />
                      )}
                      Generate GST Bill
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Awaiting payment */}
          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-800">
              Awaiting Payment ({awaitingPayment.length})
            </h2>
            {awaitingPayment.length === 0 ? (
              <EmptyState
                title="No unpaid bills"
                description="Generated bills waiting for Cash or UPI confirmation appear here."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {awaitingPayment.map((order) => {
                  const selectedMethod = payMethods[order.id] ?? "upi";
                  return (
                    <article
                      key={order.id}
                      className="rounded-2xl bg-white border border-purple-200 p-5 shadow-sm space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-bold text-slate-900">
                            Table {String(order.tableNumber).padStart(2, "0")} ·{" "}
                            {order.invoiceNo}
                          </h3>
                          <p className="text-xs text-[var(--admin-muted)]">
                            Billed {formatIstDateTime(order.billedAt)}
                          </p>
                        </div>
                        <StatusBadge status="billed" />
                      </div>

                      <div className="text-xs space-y-1 bg-slate-50 border border-slate-200 rounded-xl p-3">
                        <div className="flex justify-between text-slate-600">
                          <span>Subtotal</span>
                          <span>{formatPaise(order.subtotalPaise)}</span>
                        </div>
                        <div className="flex justify-between text-slate-600">
                          <span>CGST ({gstHalfPercent})</span>
                          <span>{formatPaise(order.cgstPaise)}</span>
                        </div>
                        <div className="flex justify-between text-slate-600">
                          <span>SGST ({gstHalfPercent})</span>
                          <span>{formatPaise(order.sgstPaise)}</span>
                        </div>
                        <div className="flex justify-between font-bold text-sm text-slate-900 pt-1.5 border-t border-slate-200">
                          <span>Total</span>
                          <span>{formatPaise(order.totalPaise)}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {(["upi", "cash"] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() =>
                              setPayMethods((prev) => ({ ...prev, [order.id]: m }))
                            }
                            className={`flex-1 rounded-xl border py-2 text-xs font-semibold uppercase transition-colors ${
                              selectedMethod === m
                                ? "border-emerald-600 bg-emerald-50 text-emerald-900"
                                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                            }`}
                          >
                            {m}
                          </button>
                        ))}
                      </div>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={busyOrderId === order.id}
                          onClick={() =>
                            setConfirmPay({
                              orderId: order.id,
                              tableNumber: order.tableNumber,
                              invoiceNo: order.invoiceNo,
                              totalPaise: order.totalPaise,
                              method: selectedMethod,
                            })
                          }
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 text-sm font-semibold disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Mark Paid ({selectedMethod.toUpperCase()})
                        </button>
                        <Link
                          href={`/admin/billing/${order.id}/invoice`}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-700"
                        >
                          <Printer className="w-4 h-4" />
                          Print
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Recent paid invoices */}
          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-800">Recent Paid Invoices</h2>
            {paidOrders.length === 0 ? (
              <EmptyState title="No paid invoices yet" />
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-[var(--admin-border)] bg-white shadow-sm">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 border-b border-[var(--admin-border)] text-xs text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Invoice</th>
                      <th className="px-4 py-3 font-semibold">Table</th>
                      <th className="px-4 py-3 font-semibold">Paid At (IST)</th>
                      <th className="px-4 py-3 font-semibold">Method</th>
                      <th className="px-4 py-3 font-semibold text-right">Total</th>
                      <th className="px-4 py-3 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paidOrders.map((order) => (
                      <tr key={order.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-medium text-slate-900">
                          {order.invoiceNo}
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          Table {String(order.tableNumber).padStart(2, "0")}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">
                          {formatIstDateTime(order.paidAt)}
                        </td>
                        <td className="px-4 py-3 uppercase text-xs font-semibold text-slate-700">
                          {order.paymentMethod}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-900">
                          {formatPaise(order.totalPaise)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link
                            href={`/admin/billing/${order.id}/invoice`}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-900"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            Invoice
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <ConfirmationDialog
        open={confirmPay !== null}
        title="Mark bill as paid?"
        message={
          confirmPay
            ? `Confirm payment of ${formatPaise(confirmPay.totalPaise)} via ${confirmPay.method.toUpperCase()} for Table ${String(
                confirmPay.tableNumber,
              ).padStart(2, "0")} (${confirmPay.invoiceNo})? This closes the order, frees the table and replaces its QR code.`
            : ""
        }
        confirmLabel="Mark Paid"
        busy={busyOrderId === confirmPay?.orderId}
        onConfirm={() => void handleConfirmPay()}
        onCancel={() => setConfirmPay(null)}
      />

      <TableQrModal
        tableId={newQrTableId}
        description="Payment saved. The old QR code no longer works, so put this new one on the table."
        onClose={() => setNewQrTableId(null)}
      />
    </div>
  );
}
