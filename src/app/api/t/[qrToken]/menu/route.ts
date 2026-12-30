import { NextResponse } from "next/server";
import { getTableAndMenuByQr } from "@/lib/customer-data";
import { QR_EXPIRED_MESSAGE } from "@/lib/constants";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ qrToken: string }> },
) {
  try {
    const { qrToken } = await context.params;
    const data = await getTableAndMenuByQr(qrToken);
    if (!data) {
      return NextResponse.json({ error: QR_EXPIRED_MESSAGE }, { status: 404 });
    }
    return NextResponse.json({
      table: { number: data.table.number },
      categories: data.categories,
      items: data.items,
    });
  } catch (err) {
    console.error("GET /api/t/[qrToken]/menu error:", err);
    return NextResponse.json(
      { error: "Unable to load menu right now." },
      { status: 500 },
    );
  }
}
