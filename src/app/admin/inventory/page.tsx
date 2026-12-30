import { InventoryClient } from "@/components/admin/InventoryClient";
import { requirePageRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminInventoryPage() {
  await requirePageRole("/admin/inventory", "admin");
  return <InventoryClient />;
}
