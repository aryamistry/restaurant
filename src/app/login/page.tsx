import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { getStaffAccess } from "@/lib/auth";
import { landingPath } from "@/lib/roles";
import { INACTIVE_STAFF_MESSAGE } from "@/lib/staff";
import { LoginForm } from "@/components/auth/LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const access = await getStaffAccess();
  const { next } = await searchParams;

  if (access.state === "active") {
    redirect(landingPath(access.session.role, next));
  }

  return (
    <main className="min-h-screen bg-[var(--admin-bg)] flex items-center justify-center p-6">
      <div className="w-full max-w-sm bg-white border border-[var(--admin-border)] rounded-2xl p-7 shadow-sm space-y-5">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 mb-2">
            <ShieldCheck className="w-4 h-4" />
            Staff Portal
          </div>
          <h1 className="text-xl font-semibold text-slate-900">Sign in</h1>
          <p className="mt-1 text-xs text-slate-500">
            Use your admin, waiter or kitchen account to access live orders.
          </p>
        </div>

        <LoginForm
          nextPath={next}
          initialError={access.state === "inactive" ? INACTIVE_STAFF_MESSAGE : undefined}
        />

        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to home
        </Link>
      </div>
    </main>
  );
}
