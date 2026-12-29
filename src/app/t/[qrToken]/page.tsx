import { notFound } from "next/navigation";
import { getCustomerOrderStatus, getTableAndMenuByQr } from "@/lib/customer-data";
import { hashDeviceToken, readDeviceTokenFromCookies } from "@/lib/device-cookie";
import { getGstLabel } from "@/lib/constants";
import { CustomerOrderClient } from "@/components/customer/CustomerOrderClient";

export const dynamic = "force-dynamic";

export default async function CustomerTablePage({
  params,
}: {
  params: Promise<{ qrToken: string }>;
}) {
  const { qrToken } = await params;

  const menuData = await getTableAndMenuByQr(qrToken);
  if (!menuData) {
    notFound();
  }

  const rawToken = await readDeviceTokenFromCookies();
  const tokenHash = rawToken ? hashDeviceToken(rawToken) : null;
  const initialStatus = await getCustomerOrderStatus(qrToken, tokenHash);

  if (!initialStatus) {
    notFound();
  }

  const gst = getGstLabel();

  return (
    <CustomerOrderClient
      qrToken={qrToken}
      tableNumber={menuData.table.number}
      categories={menuData.categories}
      initialItems={menuData.items}
      initialStatus={initialStatus}
      gstTotalPercent={gst.totalPercent}
      gstHalfPercent={gst.halfPercent}
    />
  );
}
