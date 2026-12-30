"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, ChefHat, RefreshCw } from "lucide-react";
import type { KitchenKotView } from "@/app/api/kitchen/kots/route";
import type { StaffRole } from "@/types/database";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { KOTCard } from "./KOTCard";
import { SignOutButton } from "@/components/auth/SignOutButton";

export function KitchenBoard({
  initialKots,
  staffName,
  staffRole,
}: {
  initialKots: KitchenKotView[];
  staffName: string;
  staffRole: StaffRole;
}) {
  const [kots, setKots] = useState<KitchenKotView[]>(initialKots);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [realtimeLive, setRealtimeLive] = useState(false);

  const loadKots = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    try {
      const res = await fetch("/api/kitchen/kots", { cache: "no-store" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setError(err.error || "Failed to refresh KOTs.");
        return;
      }
      const data = await res.json();
      setKots(data.kots ?? []);
      setError(null);
    } catch {
      if (manual) setError("Network error while refreshing KOTs.");
    } finally {
      if (manual) setRefreshing(false);
    }
  }, []);

  // Tick elapsed timers every second
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Supabase Realtime + 5s polling fallback
  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel("kitchen-kots-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "kots" },
        () => {
          void loadKots(false);
        },
      )
      .subscribe((status) => {
        setRealtimeLive(status === "SUBSCRIBED");
      });

    const poll = setInterval(() => {
      void loadKots(false);
    }, 5000);

    return () => {
      clearInterval(poll);
      void supabase.removeChannel(channel);
    };
  }, [loadKots]);

  const handleAdvance = async (
    kotId: string,
    nextStatus: "accepted" | "preparing" | "ready",
  ) => {
    setBusyId(kotId);
    setError(null);
    try {
      const res = await fetch(`/api/kitchen/kots/${kotId}/advance`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not update KOT status.");
      }
      await loadKots(false);
    } catch {
      setError("Network error while updating KOT.");
    } finally {
      setBusyId(null);
    }
  };

  const countBy = (status: string) => kots.filter((k) => k.status === status).length;

  return (
    <div className="min-h-screen bg-[var(--kitchen-bg)] text-[var(--kitchen-text)]">
      <header className="sticky top-0 z-20 bg-[var(--kitchen-bg)]/95 backdrop-blur border-b border-[var(--kitchen-border)]">
        <div className="max-w-7xl mx-auto px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-orange-600 flex items-center justify-center">
              <ChefHat className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold leading-tight">Kitchen Display</h1>
              <div className="flex items-center gap-2 text-xs text-[var(--kitchen-muted)]">
                <span>{staffName}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      realtimeLive ? "bg-emerald-400" : "bg-amber-400"
                    }`}
                  />
                  {realtimeLive ? "Live" : "Syncing (5s fallback)"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="hidden sm:flex items-center gap-2 text-xs font-semibold">
              <span className="rounded-lg bg-blue-500/20 text-blue-200 px-2.5 py-1">
                New: {countBy("new")}
              </span>
              <span className="rounded-lg bg-indigo-500/20 text-indigo-200 px-2.5 py-1">
                Accepted: {countBy("accepted")}
              </span>
              <span className="rounded-lg bg-orange-500/20 text-orange-200 px-2.5 py-1">
                Preparing: {countBy("preparing")}
              </span>
              <span className="rounded-lg bg-emerald-500/20 text-emerald-200 px-2.5 py-1">
                Ready: {countBy("ready")}
              </span>
            </div>

            {staffRole === "admin" && (
              <Link
                href="/admin/tables"
                className="rounded-lg border border-[var(--kitchen-border)] bg-[var(--kitchen-surface)] px-3 py-1.5 text-xs font-medium text-[var(--kitchen-text)] hover:bg-slate-700"
              >
                Admin Console
              </Link>
            )}

            <button
              type="button"
              onClick={() => void loadKots(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--kitchen-border)] bg-[var(--kitchen-surface)] px-3 py-1.5 text-xs font-medium hover:bg-slate-700 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
              Refresh
            </button>

            <SignOutButton className="border-[var(--kitchen-border)] bg-[var(--kitchen-surface)] text-[var(--kitchen-text)] hover:bg-slate-700" />
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-5 py-6 space-y-5">
        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-red-400/50 bg-red-500/20 px-4 py-3 text-sm text-red-100">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {kots.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--kitchen-border)] bg-[var(--kitchen-surface)]/50 py-20 text-center">
            <ChefHat className="w-10 h-10 mx-auto text-slate-500 mb-3" />
            <h2 className="text-lg font-semibold">No active KOTs</h2>
            <p className="mt-1 text-sm text-[var(--kitchen-muted)]">
              Confirmed customer orders will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {kots.map((kot) => (
              <KOTCard
                key={kot.id}
                kot={kot}
                nowMs={nowMs}
                busy={busyId === kot.id}
                onAdvance={handleAdvance}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
