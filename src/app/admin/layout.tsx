import { redirect } from "next/navigation";
import { getStaffSession } from "@/lib/auth";
import { Sidebar } from "@/components/admin/Sidebar";
import { Navbar } from "@/components/admin/Navbar";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getStaffSession();
  if (!session) {
    redirect("/login?next=/admin/tables");
  }
  if (session.role !== "admin") {
    redirect("/kitchen");
  }

  return (
    <div className="min-h-screen bg-[var(--admin-bg)] text-[var(--admin-text)] flex flex-col md:flex-row">
      <Sidebar />
      <div className="flex-1 min-w-0 flex flex-col">
        <Navbar staffName={session.name} />
        <main className="flex-1 p-5 md:p-6 max-w-6xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
