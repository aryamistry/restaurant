import type { DeviceStatus, KotStatus, OrderStatus, TableStatus } from "@/types/database";

type AnyStatus = KotStatus | OrderStatus | DeviceStatus | TableStatus | "low_stock";

const STATUS_STYLES: Record<AnyStatus, { label: string; className: string }> = {
  // KOT statuses
  held: {
    label: "Waiting for staff",
    className: "bg-amber-100 text-amber-900 border-amber-200",
  },
  new: {
    label: "Sent to kitchen",
    className: "bg-blue-100 text-blue-900 border-blue-200",
  },
  accepted: {
    label: "Accepted",
    className: "bg-indigo-100 text-indigo-900 border-indigo-200",
  },
  preparing: {
    label: "Preparing",
    className: "bg-orange-100 text-orange-900 border-orange-200",
  },
  ready: {
    label: "Ready",
    className: "bg-green-100 text-green-900 border-green-200",
  },
  served: {
    label: "Served",
    className: "bg-slate-100 text-slate-700 border-slate-200",
  },
  cancelled: {
    label: "Cancelled",
    className: "bg-red-100 text-red-900 border-red-200",
  },
  // Order statuses
  pending: {
    label: "Pending confirmation",
    className: "bg-amber-100 text-amber-900 border-amber-200",
  },
  open: {
    label: "Open",
    className: "bg-blue-100 text-blue-900 border-blue-200",
  },
  billed: {
    label: "Billed",
    className: "bg-purple-100 text-purple-900 border-purple-200",
  },
  paid: {
    label: "Paid",
    className: "bg-emerald-100 text-emerald-900 border-emerald-200",
  },
  // Device statuses
  confirmed: {
    label: "Confirmed",
    className: "bg-emerald-100 text-emerald-900 border-emerald-200",
  },
  rejected: {
    label: "Rejected",
    className: "bg-red-100 text-red-900 border-red-200",
  },
  // Table statuses
  Available: {
    label: "Available",
    className: "bg-emerald-100 text-emerald-900 border-emerald-200",
  },
  Occupied: {
    label: "Occupied",
    className: "bg-amber-100 text-amber-900 border-amber-200",
  },
  low_stock: {
    label: "Low stock",
    className: "bg-red-100 text-red-900 border-red-200",
  },
};

export function StatusBadge({
  status,
  labelOverride,
  className = "",
}: {
  status: AnyStatus;
  labelOverride?: string;
  className?: string;
}) {
  const cfg = STATUS_STYLES[status];
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${cfg.className} ${className}`}
    >
      {labelOverride ?? cfg.label}
    </span>
  );
}
