"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ChevronDown, ChevronUp } from "lucide-react";
import type { LowStockItem } from "@/app/api/admin/low-stock/route";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { SignOutButton } from "@/components/auth/SignOutButton";

export function Navbar({ staffName }: { staffName: string }) {
  const [lowStock, setLowStock] = useState<LowStockItem[]>([]);
  const [expanded, setExpanded] = useState(false);

  const loadLowStock = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/low-stock", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setLowStock(data.lowStock ?? []);
    } catch {
      // retry on next interval
    }
  }, []);

  useEffect(() => {
    void loadLowStock();
    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel("admin-low-stock-banner")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "ingredients" },
        () => void loadLowStock(),
      )
      .subscribe();

    const poll = setInterval(() => void loadLowStock(), 5000);
    return () => {
      clearInterval(poll);
      void supabase.removeChannel(channel);
    };
  }, [loadLowStock]);

  return (
    <div className="no-print">
      <header className="bg-white border-b border-[var(--admin-border)] px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-[var(--admin-muted)]">
          Signed in as <strong className="text-slate-800">{staffName}</strong> · Admin
        </div>

        <div className="flex items-center gap-2.5">
          {lowStock.length > 0 && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-semibold text-red-800 hover:bg-red-100"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              Low stock ({lowStock.length})
              {expanded ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          )}
          <SignOutButton className="border-[var(--admin-border)] hover:bg-slate-50" />
        </div>
      </header>

      {lowStock.length > 0 && expanded && (
        <div className="bg-red-50 border-b border-red-200 px-5 py-3">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="text-xs font-semibold text-red-900">
              Low-stock alert (quantity ≤ low limit — orders are not blocked)
            </div>
            <Link
              href="/admin/inventory"
              className="text-xs font-semibold text-red-800 underline hover:text-red-950"
            >
              Manage inventory →
            </Link>
          </div>
          <div className="flex flex-wrap gap-2">
            {lowStock.map((item) => (
              <span
                key={item.id}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs text-red-900"
              >
                <span className="font-semibold">{item.name}:</span>
                <span>
                  {item.quantity}
                  {item.unit}
                </span>
                <span className="text-red-600">
                  (limit {item.low_limit}
                  {item.unit})
                </span>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
