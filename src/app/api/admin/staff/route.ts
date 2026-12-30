import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { isStaffRole } from "@/lib/roles";
import {
  checkStaffEmail,
  checkStaffName,
  checkStaffPassword,
  type StaffView,
} from "@/lib/staff";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const USERS_PER_PAGE = 1000;

/** Emails live in Supabase Auth, not in staff_profiles. */
async function loadEmails(): Promise<Map<string, string>> {
  const admin = createSupabaseAdminClient();
  const emails = new Map<string, string>();
  for (let page = 1; ; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: USERS_PER_PAGE,
    });
    if (error) throw error;
    for (const user of data.users) emails.set(user.id, user.email ?? "");
    if (data.users.length < USERS_PER_PAGE) return emails;
  }
}

export async function GET() {
  try {
    const auth = await requireRole("admin");
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const supabase = await createSupabaseServerClient();
    const [profilesRes, emails] = await Promise.all([
      supabase
        .from("staff_profiles")
        .select("user_id, name, role, active, created_at")
        .order("created_at", { ascending: true }),
      loadEmails(),
    ]);
    if (profilesRes.error) throw profilesRes.error;

    const staff: StaffView[] = (profilesRes.data ?? []).map((p) => ({
      userId: p.user_id,
      name: p.name,
      email: emails.get(p.user_id) ?? "",
      role: p.role,
      active: p.active,
      createdAt: p.created_at,
      isSelf: p.user_id === auth.session.userId,
    }));

    return NextResponse.json({ staff }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("GET /api/admin/staff error:", err);
    return NextResponse.json({ error: "Failed to load staff." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireRole("admin");
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    let body: Record<string, unknown>;
    try {
      body = (await req.json()) ?? {};
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }

    const name = checkStaffName(body.name);
    if (!name.ok) return NextResponse.json({ error: name.error }, { status: 400 });
    const email = checkStaffEmail(body.email);
    if (!email.ok) return NextResponse.json({ error: email.error }, { status: 400 });
    const password = checkStaffPassword(body.password);
    if (!password.ok) return NextResponse.json({ error: password.error }, { status: 400 });
    if (!isStaffRole(body.role)) {
      return NextResponse.json({ error: "Choose a valid role." }, { status: 400 });
    }

    const admin = createSupabaseAdminClient();
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email: email.value,
      password: password.value,
      email_confirm: true,
    });

    if (createErr || !created.user) {
      if (
        createErr?.code === "email_exists" ||
        createErr?.code === "user_already_exists" ||
        createErr?.message.includes("already been registered")
      ) {
        return NextResponse.json(
          { error: "An account with this email already exists." },
          { status: 409 },
        );
      }
      if (createErr?.code === "weak_password") {
        return NextResponse.json(
          { error: "That password is too weak. Choose a stronger one." },
          { status: 400 },
        );
      }
      if (createErr?.code === "email_address_invalid" || createErr?.code === "validation_failed") {
        return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
      }
      console.error("Create staff auth user failed:", createErr?.code, createErr?.message);
      return NextResponse.json({ error: "Could not add staff member." }, { status: 500 });
    }

    // The signed-in admin writes the profile, so the database checks the role too.
    const userId = created.user.id;
    let profileError: string | null = null;
    try {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase
        .from("staff_profiles")
        .insert({ user_id: userId, name: name.value, role: body.role });
      profileError = error ? error.message : null;
    } catch (err) {
      profileError = err instanceof Error ? err.message : "unknown error";
    }

    if (profileError !== null) {
      console.error("Create staff profile failed:", profileError);
      // Without a profile the login is useless and would block the email address.
      const { error: undoErr } = await admin.auth.admin.deleteUser(userId);
      if (undoErr) {
        console.error(`Could not remove unused auth user ${userId}:`, undoErr.message);
      }
      return NextResponse.json({ error: "Could not add staff member." }, { status: 500 });
    }

    return NextResponse.json({ userId }, { status: 201 });
  } catch (err) {
    console.error("POST /api/admin/staff error:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Could not add staff member." }, { status: 500 });
  }
}
