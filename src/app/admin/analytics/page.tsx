import { AnalyticsClient } from "@/components/admin/AnalyticsClient";
import { requirePageRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminAnalyticsPage() {
  await requirePageRole("/admin/analytics", "admin");
  return <AnalyticsClient />;
}
