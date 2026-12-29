"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2, RefreshCw, XCircle } from "lucide-react";
import type { AdminOrderView } from "@/app/api/admin/orders/route";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { formatIstDateTime, formatIstTime, formatPaise } from "@/lib/format";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { LoadingState } from "@/components/shared/LoadingState";
import { EmptyState } from "@/components/shared/EmptyState";
import { ConfirmationDialog } from "@/components/shared/ConfirmationDialog";

const FILTERS = ["all", "pending", "open", "billed", "paid", "cancelled"] as const;

export function OrdersClient() {
  const [orders, setOrders] = useState<AdminOrderView[]>([]);
  const [statusFilter, setStatusFilter] = useState<(typeof FILTERS)[number]>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyKotId, setBusyKotId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<{
    kotId: string;
    kotNo: number;
    tableNumber: number;
  } | null>(null);

  const loadOrders = useCallback(async () => {
    try {
      const q = statusFilter === "all" ? "" : `?status=${statusFilter}`;
      const res = await fetch(`/api/admin/orders${q}`, { cache: "no-store" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setError(err.error || "Failed to load orders.");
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
  }, [statusFilter]);

  useEffect(() => {
    void loadOrders();
    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel("admin-orders-live")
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

  const markServed = async (kotId: string) => {
    setBusyKotId(kotId);
    setError(null);
    try {
      const res = await fetch(`/api/admin/kots/${kotId}/served`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not mark KOT served.");
      }
      await loadOrders();
    } catch {
      setError("Network error while updating KOT.");
    } finally {
      setBusyKotId(null);
    }
  };

  const confirmCancel = async () => {
    if (!cancelTarget) return;
    setBusyKotId(cancelTarget.kotId);
    setError(null);
    try {
      const res = await fetch(`/api/admin/kots/${cancelTarget.kotId}/cancel`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not cancel KOT.");
      }
      setCancelTarget(null);
      await loadOrders();
    } catch {
      setError("Network error while cancelling KOT.");
    } finally {
      setBusyKotId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Orders</h1>
          <p className="text-xs text-[var(--admin-muted)] mt-0.5">
            Mark ready KOTs served, or cancel held/new KOTs before kitchen accepts.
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

      {/* Status filter */}
      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setStatusFilter(f)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium capitalize border transition-colors ${
              statusFilter === f
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <LoadingState label="Loading orders..." />
      ) : orders.length === 0 ? (
        <EmptyState
          title="No orders found"
          description={
            statusFilter === "all"
              ? "Orders placed from table QRs will appear here."
              : `No orders with status "${statusFilter}".`
          }
        />
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <article
              key={order.id}
              className="rounded-2xl bg-white border border-[var(--admin-border)] p-5 shadow-sm space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-base font-bold text-slate-900">
                      Table {String(order.tableNumber).padStart(2, "0")}
                    </h2>
                    <span className="text-xs text-slate-500">
                      #{order.id.slice(0, 8).toUpperCase()}
                    </span>
                    <StatusBadge status={order.status} />
                  </div>
                  <p className="text-xs text-[var(--admin-muted)] mt-0.5">
                    Opened {formatIstDateTime(order.createdAt)}
                    {order.invoiceNo ? ` · Invoice ${order.invoiceNo}` : ""}
                    {order.totalPaise !== null ? ` · Total ${formatPaise(order.totalPaise)}` : ""}
                  </p>
                </div>

                {order.canGenerateBill && (
                  <Link
                    href="/admin/billing"
                    className="rounded-xl bg-blue-700 hover:bg-blue-800 text-white px-3.5 py-2 text-xs font-semibold"
                  >
                    Ready to bill →
                  </Link>
                )}
                {(order.status === "billed" || order.status === "paid") && (
                  <Link
                    href={`/admin/billing/${order.id}/invoice`}
                    className="rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700"
                  >
                    View Invoice
                  </Link>
                )}
              </div>

              <div className="space-y-2.5">
                {order.kots.map((kot) => {
                  const canServe = kot.status === "ready";
                  const canCancel =
                    (kot.status === "held" || kot.status === "new") &&
                    (order.status === "pending" || order.status === "open");

                  return (
                    <div
                      key={kot.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900">
                            KOT #{kot.kotNo}
                          </span>
                          <span className="text-xs text-slate-500">
                            {formatIstTime(kot.createdAt)}
                          </span>
                          <StatusBadge status={kot.status} />
                        </div>

                        <div className="flex items-center gap-2">
                          {canServe && (
                            <button
                              type="button"
                              disabled={busyKotId === kot.id}
                              onClick={() => void markServed(kot.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
                            >
                              {busyKotId === kot.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              )}
                              Mark Served
                            </button>
                          )}
                          {canCancel && (
                            <button
                              type="button"
                              disabled={busyKotId === kot.id}
                              onClick={() =>
                                setCancelTarget({
                                  kotId: kot.id,
                                  kotNo: kot.kotNo,
                                  tableNumber: order.tableNumber,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-700 px-3 py-1.5 text-xs font-medium disabled:opacity-50"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Cancel
                            </button>
                          )}
                        </div>
                      </div>

                      <ul className="space-y-1 text-xs text-slate-700">
                        {kot.items.map((it) => (
                          <li key={it.id} className="flex justify-between gap-2">
                            <span>
                              <strong>{it.quantity}×</strong> {it.name}
                              {it.note && (
                                <span className="ml-1.5 text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded">
                                  Note: {it.note}
                                </span>
                              )}
                            </span>
                            <span className="text-slate-500">
                              {formatPaise(it.pricePaise * it.quantity)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </article>
          ))}
        </div>
      )}

      <ConfirmationDialog
        open={cancelTarget !== null}
        title="Cancel KOT?"
        message={
          cancelTarget
            ? `Cancel KOT #${cancelTarget.kotNo} for Table ${String(
                cancelTarget.tableNumber,
              ).padStart(2, "0")}? This cannot be undone.`
            : ""
        }
        confirmLabel="Cancel KOT"
        destructive
        busy={busyKotId === cancelTarget?.kotId}
        onConfirm={() => void confirmCancel()}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
