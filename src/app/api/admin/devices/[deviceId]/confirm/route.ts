import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(
  _req: Request,
  context: { params: Promise<{ deviceId: string }> },
) {
  try {
    const auth = await requireRole("admin", "waiter");
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { deviceId } = await context.params;
    if (!isUuid(deviceId)) {
      return NextResponse.json({ error: "Invalid device ID." }, { status: 400 });
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("admin_confirm_device", {
      p_device_id: deviceId,
    });

    if (error) {
      const msg = error.message || "";
      if (msg.includes("FORBIDDEN")) {
        return NextResponse.json({ error: "Your role does not have access to this." }, { status: 403 });
      }
      if (msg.includes("DEVICE_NOT_FOUND")) {
        return NextResponse.json({ error: "Device request not found." }, { status: 404 });
      }
      if (msg.includes("INVALID_DEVICE_TRANSITION") || msg.includes("ORDER_CLOSED")) {
        return NextResponse.json(
          { error: "This request has already been processed." },
          { status: 409 },
        );
      }
      console.error("admin_confirm_device error:", error);
      return NextResponse.json({ error: "Could not confirm device." }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (err) {
    console.error("POST /api/admin/devices/[deviceId]/confirm error:", err);
    return NextResponse.json({ error: "Could not confirm device." }, { status: 500 });
  }
}
