import { OrdersClient } from "@/components/admin/OrdersClient";
import { requirePageRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage() {
  await requirePageRole("/admin/orders", "admin", "waiter");
  return <OrdersClient />;
}
