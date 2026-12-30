import { getGstLabel } from "@/lib/constants";
import { BillingClient } from "@/components/admin/BillingClient";
import { requirePageRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminBillingPage() {
  await requirePageRole("/admin/billing", "admin", "waiter");
  const gst = getGstLabel();
  return (
    <BillingClient
      gstTotalPercent={gst.totalPercent}
      gstHalfPercent={gst.halfPercent}
    />
  );
}
