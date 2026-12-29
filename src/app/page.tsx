import Link from "next/link";
import { ChefHat, LayoutDashboard, QrCode } from "lucide-react";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[var(--admin-bg)] text-[var(--admin-text)] flex items-center justify-center p-6">
      <div className="max-w-xl w-full bg-[var(--admin-surface)] border border-[var(--admin-border)] rounded-2xl p-8 shadow-sm">
        <div className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-[var(--admin-muted)] mb-3">
          <QrCode className="w-4 h-4" />
          Demo System
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">
          QR Restaurant Ordering &amp; Management
        </h1>
        <p className="mt-2 text-sm text-[var(--admin-muted)] leading-relaxed">
          Customers scan their table QR (<code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">/t/[qrToken]</code>) to browse, order, and track live kitchen progress. Staff sign in below.
        </p>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Link
            href="/kitchen"
            className="flex items-center gap-3 rounded-xl border border-[var(--admin-border)] p-4 hover:bg-slate-50 transition-colors"
          >
            <ChefHat className="w-5 h-5 text-[var(--admin-accent)] shrink-0" />
            <div>
              <div className="font-medium text-sm">Kitchen Display</div>
              <div className="text-xs text-[var(--admin-muted)]">Live KOTs &amp; prep status</div>
            </div>
          </Link>

          <Link
            href="/admin"
            className="flex items-center gap-3 rounded-xl border border-[var(--admin-border)] p-4 hover:bg-slate-50 transition-colors"
          >
            <LayoutDashboard className="w-5 h-5 text-[var(--admin-accent)] shrink-0" />
            <div>
              <div className="font-medium text-sm">Admin Console</div>
              <div className="text-xs text-[var(--admin-muted)]">Tables, orders, billing &amp; stock</div>
            </div>
          </Link>
        </div>

        <p className="mt-6 text-xs text-[var(--admin-muted)] border-t border-[var(--admin-border)] pt-4">
          Step 1 complete: project foundation, database schema, RLS policies, and seed data are ready. Customer ordering, Kitchen, and Admin screens will be built in Steps 2–4.
        </p>
      </div>
    </main>
  );
}
