import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { requireRole } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ tableId: string }> },
) {
  try {
    const auth = await requireRole("admin", "waiter");
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { tableId } = await context.params;
    if (!isUuid(tableId)) {
      return NextResponse.json({ error: "Invalid table ID." }, { status: 400 });
    }

    const supabase = await createSupabaseServerClient();
    const { data: table, error } = await supabase
      .from("dining_tables")
      .select("id, number, qr_token")
      .eq("id", tableId)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: "Failed to load table." }, { status: 500 });
    }
    if (!table) {
      return NextResponse.json({ error: "Table not found." }, { status: 404 });
    }

    const configuredBase = process.env.NEXT_PUBLIC_APP_URL?.trim();
    const reqOrigin = req.nextUrl.origin;
    // Prefer the current request origin when running locally so LAN/dev links match,
    // or use NEXT_PUBLIC_APP_URL in production if configured.
    const baseUrl =
      configuredBase && !configuredBase.includes("localhost")
        ? configuredBase.replace(/\/$/, "")
        : reqOrigin;

    const targetUrl = `${baseUrl}/t/${table.qr_token}`;
    const dataUrl = await QRCode.toDataURL(targetUrl, {
      width: 512,
      margin: 2,
      errorCorrectionLevel: "M",
    });

    return NextResponse.json(
      {
        tableNumber: table.number,
        targetUrl,
        dataUrl,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("GET /api/admin/tables/[tableId]/qr error:", err);
    return NextResponse.json({ error: "Could not generate QR code." }, { status: 500 });
  }
}
