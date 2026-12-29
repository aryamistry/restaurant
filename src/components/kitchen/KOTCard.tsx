"use client";

import { Check, ChefHat, Clock, Flame, Loader2 } from "lucide-react";
import type { KitchenKotView } from "@/app/api/kitchen/kots/route";
import type { KotStatus } from "@/types/database";
import { formatElapsed, formatIstTime } from "@/lib/format";

const STATUS_META: Record<
  "new" | "accepted" | "preparing" | "ready",
  {
    label: string;
    border: string;
    badge: string;
    nextStatus: "accepted" | "preparing" | "ready" | null;
    buttonLabel: string | null;
    buttonClass: string;
  }
> = {
  new: {
    label: "NEW",
    border: "border-blue-500",
    badge: "bg-blue-500/20 text-blue-200 border-blue-400/50",
    nextStatus: "accepted",
    buttonLabel: "Accept KOT",
    buttonClass: "bg-blue-600 hover:bg-blue-500 text-white",
  },
  accepted: {
    label: "ACCEPTED",
    border: "border-indigo-400",
    badge: "bg-indigo-500/20 text-indigo-200 border-indigo-400/50",
    nextStatus: "preparing",
    buttonLabel: "Start Preparing",
    buttonClass: "bg-orange-600 hover:bg-orange-500 text-white",
  },
  preparing: {
    label: "PREPARING",
    border: "border-orange-500",
    badge: "bg-orange-500/20 text-orange-200 border-orange-400/50",
    nextStatus: "ready",
    buttonLabel: "Mark Ready",
    buttonClass: "bg-emerald-600 hover:bg-emerald-500 text-white",
  },
  ready: {
    label: "READY",
    border: "border-emerald-500",
    badge: "bg-emerald-500/20 text-emerald-200 border-emerald-400/50",
    nextStatus: null,
    buttonLabel: null,
    buttonClass: "",
  },
};

export function KOTCard({
  kot,
  nowMs,
  busy,
  onAdvance,
}: {
  kot: KitchenKotView;
  nowMs: number;
  busy: boolean;
  onAdvance: (kotId: string, nextStatus: "accepted" | "preparing" | "ready") => void;
}) {
  const statusKey = (
    kot.status in STATUS_META ? kot.status : "new"
  ) as keyof typeof STATUS_META;
  const meta = STATUS_META[statusKey];
  const shortOrderId = kot.orderId.slice(0, 8).toUpperCase();

  const iconForStatus = (s: KotStatus) => {
    if (s === "preparing") return <Flame className="w-4 h-4" />;
    if (s === "ready") return <Check className="w-4 h-4" />;
    return <ChefHat className="w-4 h-4" />;
  };

  return (
    <article
      className={`rounded-2xl bg-[var(--kitchen-surface)] border-2 ${meta.border} p-5 flex flex-col gap-4 shadow-sm`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-2xl font-bold tracking-tight text-[var(--kitchen-text)]">
            Table {String(kot.tableNumber).padStart(2, "0")}
          </div>
          <div className="mt-0.5 text-sm text-[var(--kitchen-muted)] font-medium">
            KOT #{kot.kotNo} · Order #{shortOrderId}
          </div>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold tracking-wider ${meta.badge}`}
        >
          {iconForStatus(kot.status)}
          {meta.label}
        </span>
      </div>

      <div className="flex items-center justify-between text-xs text-[var(--kitchen-muted)] bg-slate-900/60 rounded-xl px-3 py-2">
        <span>Ordered {formatIstTime(kot.createdAt)}</span>
        <span className="inline-flex items-center gap-1 font-semibold text-amber-300">
          <Clock className="w-3.5 h-3.5" />
          {formatElapsed(kot.createdAt, nowMs)}
        </span>
      </div>

      <ul className="divide-y divide-[var(--kitchen-border)] flex-1">
        {kot.items.map((item) => (
          <li key={item.id} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
            <div className="flex items-baseline gap-2.5 text-base font-semibold text-[var(--kitchen-text)]">
              <span className="inline-flex items-center justify-center min-w-[2rem] rounded-lg bg-slate-700 px-2 py-0.5 text-sm font-bold text-white">
                {item.quantity}×
              </span>
              <span>{item.name}</span>
            </div>
            {item.note && (
              <div className="ml-10 rounded-lg border border-amber-400/60 bg-amber-500/20 px-2.5 py-1.5 text-sm font-semibold text-amber-200">
                NOTE: {item.note}
              </div>
            )}
          </li>
        ))}
      </ul>

      {meta.nextStatus && meta.buttonLabel ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => onAdvance(kot.id, meta.nextStatus!)}
          className={`w-full inline-flex items-center justify-center gap-2 rounded-xl py-3.5 text-base font-bold transition-colors disabled:opacity-50 ${meta.buttonClass}`}
        >
          {busy ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Updating...
            </>
          ) : (
            meta.buttonLabel
          )}
        </button>
      ) : (
        <div className="w-full text-center rounded-xl border border-emerald-500/40 bg-emerald-500/10 py-3 text-sm font-semibold text-emerald-300">
          Waiting for server pickup
        </div>
      )}
    </article>
  );
}
