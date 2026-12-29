import { NextRequest, NextResponse } from "next/server";
import { requireStaffSession } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

const ALLOWED_NEXT = new Set(["accepted", "preparing", "ready"]);

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ kotId: string }> },
) {
  try {
    const auth = await requireStaffSession();
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { kotId } = await context.params;
    if (!isUuid(kotId)) {
      return NextResponse.json({ error: "Invalid KOT ID." }, { status: 400 });
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }

    const nextStatus =
      body && typeof body === "object"
        ? (body as Record<string, unknown>).nextStatus
        : undefined;

    if (typeof nextStatus !== "string" || !ALLOWED_NEXT.has(nextStatus)) {
      return NextResponse.json(
        { error: "Invalid next status. Allowed: accepted, preparing, ready." },
        { status: 400 },
      );
    }

    // Use session-authenticated client so PostgreSQL also enforces is_staff()
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("kitchen_advance_kot", {
      p_kot_id: kotId,
      p_next_status: nextStatus,
    });

    if (error) {
      const msg = error.message || "";
      if (msg.includes("FORBIDDEN")) {
        return NextResponse.json({ error: "Forbidden." }, { status: 403 });
      }
      if (msg.includes("KOT_NOT_FOUND")) {
        return NextResponse.json({ error: "KOT not found." }, { status: 404 });
      }
      if (msg.includes("INVALID_KOT_TRANSITION")) {
        return NextResponse.json(
          { error: "Invalid status transition. Refresh and try again." },
          { status: 409 },
        );
      }
      console.error("kitchen_advance_kot error:", error);
      return NextResponse.json({ error: "Could not update KOT." }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (err) {
    console.error("POST /api/kitchen/kots/[kotId]/advance error:", err);
    return NextResponse.json({ error: "Could not update KOT." }, { status: 500 });
  }
}
