import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getGstRateBps } from "@/lib/constants";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(
  _req: Request,
  context: { params: Promise<{ orderId: string }> },
) {
  try {
    const auth = await requireRole("admin", "waiter");
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { orderId } = await context.params;
    if (!isUuid(orderId)) {
      return NextResponse.json({ error: "Invalid order ID." }, { status: 400 });
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("admin_generate_bill", {
      p_order_id: orderId,
      p_gst_bps: getGstRateBps(),
    });

    if (error) {
      const msg = error.message || "";
      if (msg.includes("FORBIDDEN")) {
        return NextResponse.json({ error: "Your role does not have access to this." }, { status: 403 });
      }
      if (msg.includes("ORDER_NOT_FOUND")) {
        return NextResponse.json({ error: "Order not found." }, { status: 404 });
      }
      if (msg.includes("KOTS_NOT_FINISHED")) {
        return NextResponse.json(
          { error: "All KOTs must be served or cancelled before billing." },
          { status: 409 },
        );
      }
      if (msg.includes("NO_SERVED_KOTS")) {
        return NextResponse.json(
          { error: "At least one KOT must be served to generate a bill." },
          { status: 409 },
        );
      }
      if (msg.includes("INVALID_ORDER_STATUS_FOR_BILL")) {
        return NextResponse.json(
          { error: "Only an open order can be billed." },
          { status: 409 },
        );
      }
      console.error("admin_generate_bill error:", error);
      return NextResponse.json({ error: "Could not generate bill." }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (err) {
    console.error("POST /api/admin/orders/[orderId]/bill error:", err);
    return NextResponse.json({ error: "Could not generate bill." }, { status: 500 });
  }
}
