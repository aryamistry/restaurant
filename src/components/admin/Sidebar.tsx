"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  ChefHat,
  ClipboardList,
  Grid2x2,
  LayoutDashboard,
  Package,
  Receipt,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { canOpenPath } from "@/lib/roles";
import type { StaffRole } from "@/types/database";

const NAV_ITEMS = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/tables", label: "Tables", icon: Grid2x2 },
  { href: "/admin/orders", label: "Orders", icon: ClipboardList },
  { href: "/admin/billing", label: "Billing", icon: Receipt },
  { href: "/admin/menu", label: "Menu", icon: UtensilsCrossed },
  { href: "/admin/inventory", label: "Inventory", icon: Package },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/admin/staff", label: "Staff", icon: Users },
];

export function Sidebar({ role }: { role: StaffRole }) {
  const pathname = usePathname();

  return (
    <aside className="no-print w-full md:w-56 shrink-0 bg-white border-b md:border-b-0 md:border-r border-[var(--admin-border)] flex md:flex-col">
      <div className="hidden md:flex items-center gap-2.5 px-5 py-4 border-b border-[var(--admin-border)]">
        <div className="h-8 w-8 rounded-lg bg-[var(--admin-accent)] text-white flex items-center justify-center font-bold text-sm">
          SC
        </div>
        <div>
          <div className="text-sm font-semibold text-slate-900 leading-tight">
            SpiceCraft
          </div>
          <div className="text-[11px] text-slate-500">
            {role === "admin" ? "Admin Console" : "Staff Console"}
          </div>
        </div>
      </div>

      <nav className="flex-1 flex md:flex-col gap-1 p-2.5 overflow-x-auto">
        {NAV_ITEMS.filter((item) => canOpenPath(role, item.href)).map(({ href, label, icon: Icon, exact }) => {
          const active = exact
            ? pathname === href
            : pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              className={`inline-flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium whitespace-nowrap transition-colors ${
                active
                  ? "bg-blue-50 text-blue-800"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {label}
            </Link>
          );
        })}

        {canOpenPath(role, "/kitchen") && (
          <div className="md:mt-auto md:pt-3 md:border-t md:border-[var(--admin-border)]">
            <Link
              href="/kitchen"
              className="inline-flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap"
            >
              <ChefHat className="w-4 h-4 shrink-0" />
              Open Kitchen
            </Link>
          </div>
        )}
      </nav>
    </aside>
  );
}
