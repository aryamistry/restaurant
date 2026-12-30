import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(
  _req: Request,
  context: { params: Promise<{ kotId: string }> },
) {
  try {
    const auth = await requireRole("admin", "waiter");
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { kotId } = await context.params;
    if (!isUuid(kotId)) {
      return NextResponse.json({ error: "Invalid KOT ID." }, { status: 400 });
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("admin_cancel_kot", {
      p_kot_id: kotId,
    });

    if (error) {
      const msg = error.message || "";
      if (msg.includes("FORBIDDEN")) {
        return NextResponse.json({ error: "Your role does not have access to this." }, { status: 403 });
      }
      if (msg.includes("KOT_NOT_FOUND")) {
        return NextResponse.json({ error: "KOT not found." }, { status: 404 });
      }
      if (msg.includes("CANNOT_CANCEL_KOT_STATUS")) {
        return NextResponse.json(
          { error: "A KOT can only be cancelled while held or new." },
          { status: 409 },
        );
      }
      if (msg.includes("ORDER_CLOSED")) {
        return NextResponse.json(
          { error: "This order is already billed or closed." },
          { status: 409 },
        );
      }
      console.error("admin_cancel_kot error:", error);
      return NextResponse.json({ error: "Could not cancel KOT." }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (err) {
    console.error("POST /api/admin/kots/[kotId]/cancel error:", err);
    return NextResponse.json({ error: "Could not cancel KOT." }, { status: 500 });
  }
}
