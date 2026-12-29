import type { ReactNode } from "react";

export function DashboardStatCard({
  label,
  value,
  hint,
  icon,
  tone = "default",
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: ReactNode;
  tone?: "default" | "warning" | "success";
}) {
  const borderClass =
    tone === "warning"
      ? "border-red-200 bg-red-50/40"
      : tone === "success"
        ? "border-emerald-200 bg-emerald-50/30"
        : "border-[var(--admin-border)] bg-white";

  return (
    <div className={`rounded-2xl border p-4 shadow-sm ${borderClass}`}>
      <div className="flex items-center justify-between gap-2 text-xs font-medium text-[var(--admin-muted)]">
        <span>{label}</span>
        {icon}
      </div>
      <div className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
        {value}
      </div>
      {hint && <div className="mt-1 text-xs text-[var(--admin-muted)]">{hint}</div>}
    </div>
  );
}
