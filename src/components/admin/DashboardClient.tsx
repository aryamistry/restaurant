"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  BellRing,
  ChefHat,
  ClipboardList,
  Grid2x2,
  IndianRupee,
  Package,
  Receipt,
  RefreshCw,
  UtensilsCrossed,
} from "lucide-react";
import type { DashboardData } from "@/app/api/admin/dashboard/route";
import { formatIstTime, formatPaise } from "@/lib/format";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { LoadingState } from "@/components/shared/LoadingState";
import { EmptyState } from "@/components/shared/EmptyState";
import { DashboardStatCard } from "./DashboardStatCard";
import type { OrderStatus } from "@/types/database";

export function DashboardClient() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/dashboard", { cache: "no-store" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setError(err.error || "Failed to load dashboard.");
        return;
      }
      const json = (await res.json()) as DashboardData;
      setData(json);
      setError(null);
    } catch {
      setError("Network error while loading dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
    const t = setInterval(() => void loadDashboard(), 8000);
    return () => clearInterval(t);
  }, [loadDashboard]);

  if (loading) return <LoadingState label="Loading dashboard..." />;

  if (error || !data) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900">
        <AlertCircle className="w-4 h-4 shrink-0" />
        <span>{error || "Dashboard data unavailable."}</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Dashboard</h1>
          <p className="text-xs text-[var(--admin-muted)] mt-0.5">
            Today&apos;s live snapshot (India time · Asia/Kolkata)
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadDashboard()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--admin-border)] bg-white px-3 py-2 text-xs font-medium hover:bg-slate-50"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {/* Pending confirmations banner */}
      {data.pendingConfirmations > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-3.5 text-amber-950">
          <div className="flex items-center gap-2.5 text-sm font-semibold">
            <BellRing className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              {data.pendingConfirmations}{" "}
              {data.pendingConfirmations === 1 ? "table request is" : "table requests are"}{" "}
              waiting for confirmation
            </span>
          </div>
          <Link
            href="/admin/tables"
            className="rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 text-xs font-semibold"
          >
            Review &amp; Confirm →
          </Link>
        </div>
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <DashboardStatCard
          label="Today's Paid Revenue"
          value={formatPaise(data.todayPaidRevenuePaise)}
          hint="Orders marked paid today (IST)"
          icon={<IndianRupee className="w-4 h-4 text-emerald-600" />}
          tone="success"
        />
        <DashboardStatCard
          label="Today's Orders"
          value={String(data.todayOrderCount)}
          hint={
            data.pendingConfirmations > 0
              ? `${data.pendingConfirmations} awaiting confirmation`
              : "No pending confirmations"
          }
          icon={<ClipboardList className="w-4 h-4 text-blue-600" />}
        />
        <DashboardStatCard
          label="Table Occupancy"
          value={`${data.occupiedTables} / ${data.totalTables}`}
          hint={`${data.availableTables} available right now`}
          icon={<Grid2x2 className="w-4 h-4 text-amber-600" />}
        />
        <DashboardStatCard
          label="Low-Stock Alerts"
          value={String(data.lowStockCount)}
          hint={
            data.lowStockCount > 0
              ? "Ingredients at or below limit"
              : "All stock levels healthy"
          }
          icon={
            <AlertTriangle
              className={`w-4 h-4 ${
                data.lowStockCount > 0 ? "text-red-600" : "text-slate-400"
              }`}
            />
          }
          tone={data.lowStockCount > 0 ? "warning" : "default"}
        />
      </div>

      {/* Quick links */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {[
          { href: "/admin/tables", label: "Tables", icon: Grid2x2 },
          { href: "/admin/orders", label: "Orders", icon: ClipboardList },
          { href: "/admin/billing", label: "Billing", icon: Receipt },
          { href: "/admin/menu", label: "Menu", icon: UtensilsCrossed },
          { href: "/admin/inventory", label: "Inventory", icon: Package },
          { href: "/kitchen", label: "Kitchen", icon: ChefHat },
        ].map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="flex items-center justify-center gap-2 rounded-xl border border-[var(--admin-border)] bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-sm"
          >
            <Icon className="w-3.5 h-3.5 text-blue-700" />
            {label}
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Popular dishes */}
        <section className="rounded-2xl border border-[var(--admin-border)] bg-white p-5 shadow-sm space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Popular Dishes (by quantity)
          </h2>
          {data.popularDishes.length === 0 ? (
            <EmptyState title="No dishes ordered yet" />
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.popularDishes.map((dish, idx) => (
                <li
                  key={dish.name}
                  className="py-2.5 flex items-center justify-between text-sm"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="h-6 w-6 rounded-full bg-slate-100 text-xs font-bold text-slate-600 flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <span className="font-medium text-slate-900">{dish.name}</span>
                  </div>
                  <span className="text-xs font-semibold text-slate-600">
                    {dish.quantity} ordered
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Recent orders */}
        <section className="rounded-2xl border border-[var(--admin-border)] bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Recent Orders</h2>
            <Link
              href="/admin/orders"
              className="text-xs font-semibold text-blue-700 hover:text-blue-900"
            >
              View all →
            </Link>
          </div>
          {data.recentOrders.length === 0 ? (
            <EmptyState title="No orders yet" />
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.recentOrders.map((ord) => (
                <li
                  key={ord.id}
                  className="py-2.5 flex items-center justify-between gap-2 text-sm"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900">
                      Table {String(ord.tableNumber).padStart(2, "0")}{" "}
                      <span className="text-xs font-normal text-slate-500">
                        · {formatIstTime(ord.createdAt)}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500">
                      {ord.invoiceNo
                        ? `${ord.invoiceNo} · ${formatPaise(ord.totalPaise)}`
                        : `#${ord.id.slice(0, 8).toUpperCase()}`}
                    </div>
                  </div>
                  <StatusBadge status={ord.status as OrderStatus} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
