import { DashboardClient } from "@/components/admin/DashboardClient";
import { requirePageRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  await requirePageRole("/admin", "admin");
  return <DashboardClient />;
}
