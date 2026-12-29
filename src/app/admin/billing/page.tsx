import { getGstLabel } from "@/lib/constants";
import { BillingClient } from "@/components/admin/BillingClient";

export const dynamic = "force-dynamic";

export default function AdminBillingPage() {
  const gst = getGstLabel();
  return (
    <BillingClient
      gstTotalPercent={gst.totalPercent}
      gstHalfPercent={gst.halfPercent}
    />
  );
}
