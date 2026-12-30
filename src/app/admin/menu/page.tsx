import { MenuManagementClient } from "@/components/admin/MenuManagementClient";
import { requirePageRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminMenuPage() {
  await requirePageRole("/admin/menu", "admin");
  return <MenuManagementClient />;
}
