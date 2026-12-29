"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, BarChart3, Loader2, RefreshCw, Sparkles } from "lucide-react";
import type { AnalyticsResponse } from "@/lib/analytics";
import { formatPaise } from "@/lib/format";
import { LoadingState } from "@/components/shared/LoadingState";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { DashboardStatCard } from "./DashboardStatCard";

export function AnalyticsClient() {
  const [coverDays, setCoverDays] = useState(7);
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<{
    advice: string;
    source: "gemini" | "calculated";
    note: string;
  } | null>(null);

  const loadAnalytics = useCallback(async (days: number) => {
    try {
      const res = await fetch(`/api/admin/analytics?coverDays=${days}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setError(err.error || "Failed to load analytics.");
        return;
      }
      const json = (await res.json()) as AnalyticsResponse;
      setData(json);
      setError(null);
    } catch {
      setError("Network error while loading analytics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAnalytics(coverDays);
  }, [coverDays, loadAnalytics]);

  const generateAdvice = async () => {
    setAiLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/analytics/insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ coverDays }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not generate advice.");
        return;
      }
      setAiResult({ advice: json.advice, source: json.source, note: json.note });
    } catch {
      setError("Network error while generating AI advice.");
    } finally {
      setAiLoading(false);
    }
  };

  if (loading) return <LoadingState label="Loading analytics..." />;

  if (error && !data) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900">
        <AlertCircle className="w-4 h-4 shrink-0" />
        <span>{error}</span>
      </div>
    );
  }

  if (!data) return null;

  const activeHours = data.peakHours.filter((h) => h.kotCount > 0);
  const maxKotCount = Math.max(1, ...data.peakHours.map((h) => h.kotCount));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Analytics &amp; Stock Insights
          </h1>
          <p className="text-xs text-[var(--admin-muted)] mt-0.5">
            Last 30 days sales &amp; peak hours (India time · Asia/Kolkata) · 7-day
            stock forecast
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadAnalytics(coverDays)}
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

      {/* Sales KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <DashboardStatCard
          label="30-Day Paid Revenue"
          value={formatPaise(data.sales.totalRevenuePaise)}
          hint={`${data.sales.paidOrderCount} paid orders`}
          tone="success"
        />
        <DashboardStatCard
          label="Average Order Value"
          value={formatPaise(data.sales.avgOrderValuePaise)}
          hint="Incl. GST"
        />
        <DashboardStatCard
          label="UPI Payments"
          value={formatPaise(data.sales.byMethod.upiPaise)}
          hint={`${data.sales.byMethod.upiCount} orders`}
        />
        <DashboardStatCard
          label="Cash Payments"
          value={formatPaise(data.sales.byMethod.cashPaise)}
          hint={`${data.sales.byMethod.cashCount} orders`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Daily sales table */}
        <section className="rounded-2xl border border-[var(--admin-border)] bg-white p-5 shadow-sm space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Daily Sales (IST)</h2>
          {data.sales.daily.length === 0 ? (
            <EmptyState title="No paid orders in the last 30 days" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 font-medium">Date</th>
                    <th className="py-2 font-medium text-right">Orders</th>
                    <th className="py-2 font-medium text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.sales.daily.map((row) => (
                    <tr key={row.date}>
                      <td className="py-2 font-medium text-slate-900">{row.date}</td>
                      <td className="py-2 text-right text-slate-600">
                        {row.orderCount}
                      </td>
                      <td className="py-2 text-right font-semibold text-slate-900">
                        {formatPaise(row.revenuePaise)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Peak hours */}
        <section className="rounded-2xl border border-[var(--admin-border)] bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-blue-700" />
            <h2 className="text-sm font-semibold text-slate-900">
              Peak Hours (KOTs per hour · IST)
            </h2>
          </div>
          {activeHours.length === 0 ? (
            <EmptyState title="No KOT activity yet" />
          ) : (
            <div className="space-y-2">
              {activeHours.map((h) => {
                const pct = Math.max(8, Math.round((h.kotCount / maxKotCount) * 100));
                return (
                  <div key={h.hour} className="flex items-center gap-3 text-xs">
                    <span className="w-12 font-medium text-slate-600 shrink-0">
                      {h.label}
                    </span>
                    <div className="flex-1 h-5 rounded-lg bg-slate-100 overflow-hidden">
                      <div
                        style={{ width: `${pct}%` }}
                        className="h-full rounded-lg bg-blue-600 transition-all"
                      />
                    </div>
                    <span className="w-8 text-right font-semibold text-slate-900">
                      {h.kotCount}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* AI Stock Run-out & Reorder Advice */}
      <section className="rounded-2xl border border-[var(--admin-border)] bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-semibold text-slate-900">
                Stock Run-Out &amp; Reorder Insights
              </h2>
              {data.hasSampleData && (
                <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                  Includes Sample data
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Calculated server-side from 7-day average daily use. Gemini only rewrites
              these numbers as plain advice.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs text-slate-600 flex items-center gap-1.5">
              Cover days:
              <select
                value={coverDays}
                onChange={(e) => setCoverDays(Number(e.target.value))}
                className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-medium"
              >
                {[3, 5, 7, 10, 14].map((d) => (
                  <option key={d} value={d}>
                    {d} days
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              disabled={aiLoading}
              onClick={() => void generateAdvice()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-2 text-xs font-semibold disabled:opacity-50"
            >
              {aiLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              Generate Advice
            </button>
          </div>
        </div>

        {aiResult && (
          <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-blue-900">
              <span className="inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                {aiResult.source === "gemini"
                  ? "Gemini Summary"
                  : "Calculated Summary (Fallback)"}
              </span>
              <span className="font-normal text-blue-700">{aiResult.note}</span>
            </div>
            <p className="text-xs text-slate-800 whitespace-pre-line leading-relaxed">
              {aiResult.advice}
            </p>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-y border-slate-200 text-slate-600">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Ingredient</th>
                <th className="px-3 py-2.5 font-semibold text-right">Current</th>
                <th className="px-3 py-2.5 font-semibold text-right">Avg / Day (7d)</th>
                <th className="px-3 py-2.5 font-semibold text-right">Days Left</th>
                <th className="px-3 py-2.5 font-semibold text-right">
                  Reorder ({coverDays}d cover)
                </th>
                <th className="px-3 py-2.5 font-semibold">Source / Alert</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.stockInsights.map((row) => (
                <tr
                  key={row.ingredientId}
                  className={row.isLow ? "bg-red-50/40" : "hover:bg-slate-50/60"}
                >
                  <td className="px-3 py-2.5 font-medium text-slate-900">{row.name}</td>
                  <td className="px-3 py-2.5 text-right text-slate-700">
                    {row.quantity} {row.unit}
                  </td>
                  <td className="px-3 py-2.5 text-right text-slate-600">
                    {row.avgDailyUse > 0 ? `${row.avgDailyUse} ${row.unit}` : "—"}
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold text-slate-900">
                    {row.daysLeft !== null ? `${row.daysLeft}d` : "Not enough data"}
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold text-blue-800">
                    {row.daysLeft !== null ? `${row.reorderQty} ${row.unit}` : "—"}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {row.isLow && <StatusBadge status="low_stock" />}
                      {row.usesSampleData && (
                        <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                          Sample data
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
