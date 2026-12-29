"use client";

import Link from "next/link";
import { CheckCircle2, Loader2, QrCode, XCircle } from "lucide-react";
import type { AdminTableView } from "@/app/api/admin/tables/route";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatIstTime } from "@/lib/format";

export function TableCard({
  table,
  busyDeviceId,
  onConfirmDevice,
  onRejectDevice,
  onOpenQr,
}: {
  table: AdminTableView;
  busyDeviceId: string | null;
  onConfirmDevice: (deviceId: string) => void;
  onRejectDevice: (deviceId: string) => void;
  onOpenQr: (table: AdminTableView) => void;
}) {
  const hasPending = table.pendingConfirmations.length > 0;

  return (
    <article
      className={`rounded-2xl bg-white border p-4 flex flex-col gap-3 shadow-sm ${
        hasPending ? "border-amber-300 ring-1 ring-amber-200" : "border-[var(--admin-border)]"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-lg font-bold text-slate-900">
            Table {String(table.number).padStart(2, "0")}
          </h3>
          {table.activeOrder ? (
            <div className="text-xs text-[var(--admin-muted)] mt-0.5">
              Order #{table.activeOrder.id.slice(0, 8).toUpperCase()} ·{" "}
              {table.activeOrder.kotCount}{" "}
              {table.activeOrder.kotCount === 1 ? "KOT" : "KOTs"}
            </div>
          ) : (
            <div className="text-xs text-[var(--admin-muted)] mt-0.5">No active order</div>
          )}
        </div>
        <StatusBadge status={table.status} />
      </div>

      {table.activeOrder && (
        <div className="flex items-center justify-between text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
          <span className="text-slate-600">Order status</span>
          <StatusBadge status={table.activeOrder.status} />
        </div>
      )}

      {hasPending && (
        <div className="space-y-2.5">
          {table.pendingConfirmations.map((req) => (
            <div
              key={req.deviceId}
              className="rounded-xl border border-amber-200 bg-amber-50 p-3 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-amber-900">
                  Confirmation needed
                </span>
                <span className="text-[11px] text-amber-800">
                  {formatIstTime(req.requestedAt)}
                </span>
              </div>

              {req.heldKots.map((kot) => (
                <div key={kot.id} className="text-xs text-amber-950 space-y-0.5">
                  <div className="font-semibold">KOT #{kot.kotNo}</div>
                  {kot.items.map((it) => (
                    <div key={it.id}>
                      {it.quantity}× {it.name}
                      {it.note ? ` — "${it.note}"` : ""}
                    </div>
                  ))}
                </div>
              ))}

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  disabled={busyDeviceId === req.deviceId}
                  onClick={() => onConfirmDevice(req.deviceId)}
                  className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white py-1.5 text-xs font-semibold disabled:opacity-50"
                >
                  {busyDeviceId === req.deviceId ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  Confirm
                </button>
                <button
                  type="button"
                  disabled={busyDeviceId === req.deviceId}
                  onClick={() => onRejectDevice(req.deviceId)}
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-700 px-3 py-1.5 text-xs font-medium disabled:opacity-50"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-auto pt-2 flex items-center justify-between gap-2 border-t border-slate-100">
        <button
          type="button"
          onClick={() => onOpenQr(table)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700"
        >
          <QrCode className="w-3.5 h-3.5" />
          QR Code
        </button>

        {table.activeOrder && (
          <Link
            href={
              table.activeOrder.status === "billed"
                ? "/admin/billing"
                : "/admin/orders"
            }
            className="text-xs font-semibold text-blue-700 hover:text-blue-900"
          >
            {table.activeOrder.status === "billed" ? "Go to billing →" : "View order →"}
          </Link>
        )}
      </div>
    </article>
  );
}
