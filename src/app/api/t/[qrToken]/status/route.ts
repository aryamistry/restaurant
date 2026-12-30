import { NextRequest, NextResponse } from "next/server";
import { getCustomerOrderStatus } from "@/lib/customer-data";
import { QR_EXPIRED_MESSAGE } from "@/lib/constants";
import { hashDeviceToken, readDeviceTokenFromRequest } from "@/lib/device-cookie";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ qrToken: string }> },
) {
  try {
    const { qrToken } = await context.params;
    const rawToken = readDeviceTokenFromRequest(req);
    const tokenHash = rawToken ? hashDeviceToken(rawToken) : null;

    const status = await getCustomerOrderStatus(qrToken, tokenHash);
    if (!status) {
      return NextResponse.json({ error: QR_EXPIRED_MESSAGE }, { status: 404 });
    }

    return NextResponse.json(status, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    console.error("GET /api/t/[qrToken]/status error:", err);
    return NextResponse.json(
      { error: "Unable to load order status." },
      { status: 500 },
    );
  }
}
