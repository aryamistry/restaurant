"use client";

import { CheckCircle2, Clock, PlusCircle, Receipt, XCircle } from "lucide-react";
import type { CustomerOrderStatusResponse } from "@/lib/customer-data";
import { formatIstDateTime, formatIstTime, formatPaise } from "@/lib/format";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { RESTAURANT_DEMO_INFO } from "@/lib/constants";

const KOT_STEPS = ["new", "accepted", "preparing", "ready", "served"] as const;

export function OrderTracker({
  statusData,
  gstHalfPercent,
  onAddMore,
  onStartNewOrder,
}: {
  statusData: CustomerOrderStatusResponse;
  gstHalfPercent: string;
  onAddMore: () => void;
  onStartNewOrder: () => void;
}) {
  if (statusData.state === "rejected") {
    return (
      <section className="rounded-2xl border border-red-200 bg-red-50 p-5 text-red-900 space-y-2">
        <div className="flex items-center gap-2 font-semibold text-sm">
          <XCircle className="w-5 h-5 shrink-0" />
          Order request declined
        </div>
        <p className="text-xs leading-relaxed">
          Staff could not confirm this device for Table {statusData.tableNumber}. Please
          speak with a staff member for assistance.
        </p>
      </section>
    );
  }

  const order = statusData.order;
  if (!order) return null;

  const isPending = statusData.state === "pending";
  const isBilled = order.status === "billed";
  const isPaid = statusData.state === "paid" || order.status === "paid";

  const activeTotalPaise = order.kots
    .filter((k) => k.status !== "cancelled")
    .reduce(
      (sum, k) => sum + k.items.reduce((s, it) => s + it.pricePaise * it.quantity, 0),
      0,
    );

  return (
    <section className="space-y-4">
      {isPending && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950 space-y-1.5">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <Clock className="w-4 h-4 shrink-0" />
            Waiting for staff confirmation
          </div>
          <p className="text-xs leading-relaxed text-amber-900">
            Your order has been received. A staff member will confirm your table shortly
            and send it straight to the kitchen. This screen updates automatically.
          </p>
        </div>
      )}

      {isBilled && (
        <div className="rounded-2xl border border-purple-200 bg-purple-50 p-4 text-purple-950 space-y-1">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <Receipt className="w-4 h-4 shrink-0" />
            Bill generated ({order.invoiceNo})
          </div>
          <p className="text-xs text-purple-900">
            No new items can be added after billing. Please ask staff if you need anything
            else.
          </p>
        </div>
      )}

      {isPaid && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950 space-y-2">
          <div className="flex items-center gap-2 font-semibold text-base">
            <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-700" />
            Payment received — thank you!
          </div>
          <p className="text-xs text-emerald-900">
            Paid via <strong className="uppercase">{order.paymentMethod}</strong> on{" "}
            {formatIstDateTime(order.paidAt)}. Your receipt stays available here for 30
            minutes.
          </p>
          <button
            type="button"
            onClick={onStartNewOrder}
            className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-700 text-white px-4 py-2 text-xs font-semibold"
          >
            Start new order
          </button>
        </div>
      )}

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--cust-text)]">
            {isPending ? "Your submitted order" : "Order status"}
          </h2>
          {!isPending && !isBilled && !isPaid && (
            <button
              type="button"
              onClick={onAddMore}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--cust-accent)] hover:bg-[var(--cust-accent-hover)] text-white px-3.5 py-1.5 text-xs font-semibold"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              Add more items
            </button>
          )}
        </div>

        {order.kots.map((kot) => {
          const stepIndex = KOT_STEPS.indexOf(kot.status as (typeof KOT_STEPS)[number]);
          return (
            <div
              key={kot.id}
              className="rounded-2xl border border-[var(--cust-border)] bg-[var(--cust-surface)] p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-sm text-[var(--cust-text)]">
                    KOT #{kot.kotNo}
                  </span>
                  <span className="ml-2 text-xs text-[var(--cust-muted)]">
                    {formatIstTime(kot.createdAt)}
                  </span>
                </div>
                <StatusBadge status={kot.status} />
              </div>

              {kot.status !== "held" && kot.status !== "cancelled" && (
                <div className="grid grid-cols-5 gap-1">
                  {KOT_STEPS.map((step, idx) => (
                    <div key={step} className="space-y-1">
                      <div
                        className={`h-1.5 rounded-full ${
                          idx <= stepIndex
                            ? "bg-[var(--cust-accent)]"
                            : "bg-[var(--cust-border)]"
                        }`}
                      />
                      <div className="text-[10px] text-center capitalize text-[var(--cust-muted)]">
                        {step === "new" ? "Sent" : step}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <ul className="divide-y divide-[var(--cust-border)]/70">
                {kot.items.map((item) => (
                  <li key={item.id} className="py-2 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm text-[var(--cust-text)]">
                        <span className="font-semibold">{item.quantity}×</span> {item.name}
                      </div>
                      {item.note && (
                        <div className="text-xs text-amber-800 bg-amber-50 rounded px-1.5 py-0.5 mt-1 inline-block">
                          Note: {item.note}
                        </div>
                      )}
                    </div>
                    <span className="text-sm font-medium text-[var(--cust-text)] whitespace-nowrap">
                      {formatPaise(item.pricePaise * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      {/* Bill summary */}
      {(isBilled || isPaid) && order.totalPaise !== null ? (
        <div className="rounded-2xl border border-[var(--cust-border)] bg-[var(--cust-surface)] p-4 space-y-2 text-sm">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-[var(--cust-text)]">
              Invoice {order.invoiceNo}
            </span>
            <StatusBadge status={isPaid ? "paid" : "billed"} />
          </div>
          <div className="flex justify-between text-[var(--cust-muted)]">
            <span>Subtotal</span>
            <span>{formatPaise(order.subtotalPaise)}</span>
          </div>
          <div className="flex justify-between text-[var(--cust-muted)]">
            <span>CGST ({gstHalfPercent})</span>
            <span>{formatPaise(order.cgstPaise)}</span>
          </div>
          <div className="flex justify-between text-[var(--cust-muted)]">
            <span>SGST ({gstHalfPercent})</span>
            <span>{formatPaise(order.sgstPaise)}</span>
          </div>
          <div className="flex justify-between font-semibold text-base pt-2 border-t border-[var(--cust-border)]">
            <span>Total</span>
            <span>{formatPaise(order.totalPaise)}</span>
          </div>
          <p className="text-[11px] text-[var(--cust-muted)] pt-1">
            {RESTAURANT_DEMO_INFO.name} · GSTIN: {RESTAURANT_DEMO_INFO.gstin}
          </p>
        </div>
      ) : (
        !isPending &&
        activeTotalPaise > 0 && (
          <div className="rounded-2xl border border-[var(--cust-border)] bg-[var(--cust-surface)] px-4 py-3 flex items-center justify-between text-sm">
            <span className="text-[var(--cust-muted)]">Running subtotal (excl. GST)</span>
            <span className="font-semibold text-[var(--cust-text)]">
              {formatPaise(activeTotalPaise)}
            </span>
          </div>
        )
      )}
    </section>
  );
}
