"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, ChefHat, Loader2, RefreshCw, XCircle } from "lucide-react";
import type { PendingConfirmationView } from "@/app/api/admin/pending-confirmations/route";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { formatIstTime } from "@/lib/format";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { EmptyState } from "@/components/shared/EmptyState";

export function PendingConfirmationsClient({
  staffName,
}: {
  staffName: string;
}) {
  const [pending, setPending] = useState<PendingConfirmationView[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadPending = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/pending-confirmations", {
        cache: "no-store",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setError(err.error || "Failed to load pending confirmations.");
        return;
      }
      const data = await res.json();
      setPending(data.pending ?? []);
      setError(null);
    } catch {
      setError("Network error while loading confirmations.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPending();
    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel("admin-pending-confirmations")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "order_devices" },
        () => void loadPending(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "kots" },
        () => void loadPending(),
      )
      .subscribe();

    const poll = setInterval(() => void loadPending(), 4000);
    return () => {
      clearInterval(poll);
      void supabase.removeChannel(channel);
    };
  }, [loadPending]);

  const act = async (deviceId: string, action: "confirm" | "reject") => {
    setBusyId(deviceId);
    setError(null);
    try {
      const res = await fetch(`/api/admin/devices/${deviceId}/${action}`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || `Could not ${action} request.`);
      }
      await loadPending();
    } catch {
      setError(`Network error while trying to ${action}.`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--admin-bg)] text-[var(--admin-text)]">
      <header className="bg-white border-b border-[var(--admin-border)]">
        <div className="max-w-4xl mx-auto px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold">Pending Table Confirmations</h1>
            <p className="text-xs text-[var(--admin-muted)]">
              Signed in as {staffName} · Confirm devices to send held KOTs to the kitchen
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/kitchen"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--admin-border)] px-3 py-1.5 text-xs font-medium hover:bg-slate-50"
            >
              <ChefHat className="w-3.5 h-3.5" />
              Open Kitchen
            </Link>
            <button
              type="button"
              onClick={() => void loadPending()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--admin-border)] px-3 py-1.5 text-xs font-medium hover:bg-slate-50"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
            <SignOutButton className="border-[var(--admin-border)] hover:bg-slate-50" />
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-5 py-6 space-y-4">
        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="py-12 flex justify-center text-sm text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin mr-2" />
            Loading requests...
          </div>
        ) : pending.length === 0 ? (
          <EmptyState
            title="No pending confirmations"
            description="When a new phone scans a table QR and places its first order, it appears here automatically."
          />
        ) : (
          <div className="space-y-3">
            {pending.map((req) => (
              <div
                key={req.deviceId}
                className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold">
                      Table {String(req.tableNumber).padStart(2, "0")}
                    </h2>
                    <p className="text-xs text-[var(--admin-muted)]">
                      Requested at {formatIstTime(req.requestedAt)} · Order status:{" "}
                      {req.orderStatus}
                    </p>
                  </div>
                  <span className="rounded-full bg-amber-100 text-amber-900 border border-amber-200 px-2.5 py-0.5 text-xs font-medium">
                    Held for confirmation
                  </span>
                </div>

                {req.heldKots.map((kot) => (
                  <div
                    key={kot.id}
                    className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5"
                  >
                    <div className="text-xs font-semibold text-slate-700">
                      KOT #{kot.kotNo}
                    </div>
                    <ul className="space-y-1 text-sm">
                      {kot.items.map((it) => (
                        <li key={it.id}>
                          <span className="font-semibold">{it.quantity}×</span> {it.name}
                          {it.note && (
                            <span className="ml-2 text-xs text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded">
                              Note: {it.note}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busyId === req.deviceId}
                    onClick={() => void act(req.deviceId, "confirm")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-sm font-semibold disabled:opacity-50"
                  >
                    {busyId === req.deviceId ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                    Confirm &amp; Send to Kitchen
                  </button>
                  <button
                    type="button"
                    disabled={busyId === req.deviceId}
                    onClick={() => void act(req.deviceId, "reject")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white hover:bg-red-50 text-red-700 px-4 py-2 text-sm font-medium disabled:opacity-50"
                  >
                    <XCircle className="w-4 h-4" />
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
