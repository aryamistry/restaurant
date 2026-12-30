import { notFound } from "next/navigation";
import { getCustomerOrderStatus, getTableAndMenuByQr } from "@/lib/customer-data";
import { hashDeviceToken, readDeviceTokenFromCookies } from "@/lib/device-cookie";
import { getGstLabel } from "@/lib/constants";
import { welcomeSeenKey } from "@/lib/customer/config";
import { CustomerOrderClient } from "@/components/customer/CustomerOrderClient";

export const dynamic = "force-dynamic";

export default async function CustomerTablePage({
  params,
}: {
  params: Promise<{ qrToken: string }>;
}) {
  const { qrToken } = await params;

  const rawToken = await readDeviceTokenFromCookies();
  const tokenHash = rawToken ? hashDeviceToken(rawToken) : null;
  const initialStatus = await getCustomerOrderStatus(qrToken, tokenHash);

  if (!initialStatus) {
    notFound();
  }

  const gst = getGstLabel();

  // The table has a new link; this device may only look at its own receipt.
  if (initialStatus.receiptOnly) {
    return (
      <CustomerOrderClient
        qrToken={qrToken}
        tableNumber={initialStatus.tableNumber}
        categories={[]}
        initialItems={[]}
        initialStatus={initialStatus}
        gstTotalPercent={gst.totalPercent}
        gstHalfPercent={gst.halfPercent}
      />
    );
  }

  const menuData = await getTableAndMenuByQr(qrToken);
  if (!menuData) {
    notFound();
  }

  // Runs before first paint so a refresh never flashes the welcome screen again.
  const hideSeenWelcome = `try{if(sessionStorage.getItem(${JSON.stringify(
    welcomeSeenKey(menuData.table.number),
  )})){var s=document.createElement("style");s.id="cust-welcome-seen";s.textContent=".cust-welcome{display:none!important}";document.head.appendChild(s)}}catch(e){}`;

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: hideSeenWelcome }} />
      <CustomerOrderClient
        qrToken={qrToken}
        tableNumber={menuData.table.number}
        categories={menuData.categories}
        initialItems={menuData.items}
        initialStatus={initialStatus}
        gstTotalPercent={gst.totalPercent}
        gstHalfPercent={gst.halfPercent}
      />
    </>
  );
}
