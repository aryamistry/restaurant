import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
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

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }

    const method =
      body && typeof body === "object"
        ? (body as Record<string, unknown>).paymentMethod
        : undefined;

    if (method !== "cash" && method !== "upi") {
      return NextResponse.json(
        { error: "Payment method must be cash or upi." },
        { status: 400 },
      );
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("admin_mark_paid", {
      p_order_id: orderId,
      p_payment_method: method,
    });

    if (error) {
      const msg = error.message || "";
      if (msg.includes("FORBIDDEN")) {
        return NextResponse.json({ error: "Your role does not have access to this." }, { status: 403 });
      }
      if (msg.includes("ORDER_NOT_FOUND")) {
        return NextResponse.json({ error: "Order not found." }, { status: 404 });
      }
      if (msg.includes("ORDER_NOT_BILLED")) {
        return NextResponse.json(
          { error: "Generate the bill before marking it paid." },
          { status: 409 },
        );
      }
      console.error("admin_mark_paid error:", error);
      return NextResponse.json({ error: "Could not mark order paid." }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (err) {
    console.error("POST /api/admin/orders/[orderId]/pay error:", err);
    return NextResponse.json({ error: "Could not mark order paid." }, { status: 500 });
  }
}
