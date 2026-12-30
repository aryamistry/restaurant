import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { isStaffRole } from "@/lib/roles";
import {
  checkStaffName,
  LAST_ADMIN_MESSAGE,
  SELF_CHANGE_MESSAGE,
  staffRuleError,
} from "@/lib/staff";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validation";
import type { StaffRole } from "@/types/database";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ userId: string }> };

export async function PATCH(req: NextRequest, context: Context) {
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

    const updates: { name?: string; role?: StaffRole; active?: boolean } = {};
    if (body.name !== undefined) {
      const name = checkStaffName(body.name);
      if (!name.ok) return NextResponse.json({ error: name.error }, { status: 400 });
      updates.name = name.value;
    }
    if (body.role !== undefined) {
      if (!isStaffRole(body.role)) {
        return NextResponse.json({ error: "Choose a valid role." }, { status: 400 });
      }
      updates.role = body.role;
    }
    if (body.active !== undefined) {
      if (typeof body.active !== "boolean") {
        return NextResponse.json({ error: "Invalid status." }, { status: 400 });
      }
      updates.active = body.active;
    }
    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
    }

    const isSelf = userId.toLowerCase() === auth.session.userId;
    if (isSelf && ((updates.role && updates.role !== "admin") || updates.active === false)) {
      return NextResponse.json({ error: SELF_CHANGE_MESSAGE }, { status: 409 });
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("staff_profiles")
      .update(updates)
      .eq("user_id", userId)
      .select("user_id")
      .maybeSingle();

    if (error) {
      const rule = staffRuleError(error.message || "");
      if (rule) return NextResponse.json({ error: rule }, { status: 409 });
      console.error("PATCH /api/admin/staff/[userId] error:", error);
      return NextResponse.json({ error: "Could not update staff member." }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ error: "Staff member not found." }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("PATCH /api/admin/staff/[userId] error:", err);
    return NextResponse.json({ error: "Could not update staff member." }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, context: Context) {
  try {
    const auth = await requireRole("admin");
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { userId } = await context.params;
    if (!isUuid(userId)) {
      return NextResponse.json({ error: "Invalid staff ID." }, { status: 400 });
    }
    if (userId.toLowerCase() === auth.session.userId) {
      return NextResponse.json({ error: SELF_CHANGE_MESSAGE }, { status: 409 });
    }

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

    // Deleting the login also deletes the profile, in one database transaction.
    const admin = createSupabaseAdminClient();
    const { error } = await admin.auth.admin.deleteUser(userId);
    if (error) {
      // Supabase Auth hides why the database refused, so look at the likely reason.
      const { data: others } = await admin
        .from("staff_profiles")
        .select("user_id")
        .eq("role", "admin")
        .eq("active", true)
        .neq("user_id", userId)
        .limit(1);
      if (others && others.length === 0) {
        return NextResponse.json({ error: LAST_ADMIN_MESSAGE }, { status: 409 });
      }
      console.error("Delete staff auth user failed:", error.code, error.message);
      return NextResponse.json({ error: "Could not delete staff member." }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/admin/staff/[userId] error:", err);
    return NextResponse.json({ error: "Could not delete staff member." }, { status: 500 });
  }
}
