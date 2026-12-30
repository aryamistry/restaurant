import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { checkStaffPassword } from "@/lib/staff";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ userId: string }> },
) {
  try {
    const auth = await requireRole("admin");
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { userId } = await context.params;
    if (!isUuid(userId)) {
      return NextResponse.json({ error: "Invalid staff ID." }, { status: 400 });
    }

    let body: Record<string, unknown>;
    try {
      body = (await req.json()) ?? {};
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }

    const password = checkStaffPassword(body.password);
    if (!password.ok) return NextResponse.json({ error: password.error }, { status: 400 });

    // Only accounts listed on the staff page can be changed from it.
    const supabase = await createSupabaseServerClient();
    const { data: target, error: findErr } = await supabase
      .from("staff_profiles")
      .select("user_id")
      .eq("user_id", userId)
      .maybeSingle();
    if (findErr) throw findErr;
    if (!target) {
      return NextResponse.json({ error: "Staff member not found." }, { status: 404 });
    }

    const admin = createSupabaseAdminClient();
    const { error } = await admin.auth.admin.updateUserById(userId, {
      password: password.value,
    });
    if (error) {
      if (error.code === "weak_password") {
        return NextResponse.json(
          { error: "That password is too weak. Choose a stronger one." },
          { status: 400 },
        );
      }
      console.error("Reset staff password failed:", error.code, error.message);
      return NextResponse.json({ error: "Could not reset the password." }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(
      "POST /api/admin/staff/[userId]/password error:",
      err instanceof Error ? err.message : err,
    );
    return NextResponse.json({ error: "Could not reset the password." }, { status: 500 });
  }
}
