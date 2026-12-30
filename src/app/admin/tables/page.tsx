import { TablesClient } from "@/components/admin/TablesClient";
import { requirePageRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminTablesPage() {
  const session = await requirePageRole("/admin/tables", "admin", "waiter");
  return <TablesClient canCreate={session.role === "admin"} />;
}
