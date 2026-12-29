import { createSupabaseServerClient } from "./supabase/server";
import type { StaffRole } from "@/types/database";

export interface StaffSession {
  userId: string;
  email: string;
  name: string;
  role: StaffRole;
}

export async function getStaffSession(): Promise<StaffSession | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();

  if (userErr || !user) return null;

  const { data: profile, error: profErr } = await supabase
    .from("staff_profiles")
    .select("user_id, name, role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (profErr || !profile) return null;

  return {
    userId: profile.user_id,
    email: user.email ?? "",
    name: profile.name,
    role: profile.role as StaffRole,
  };
}

export async function requireStaffSession(): Promise<
  { ok: true; session: StaffSession } | { ok: false; status: number; error: string }
> {
  const session = await getStaffSession();
  if (!session) {
    return { ok: false, status: 401, error: "Authentication required." };
  }
  return { ok: true, session };
}

export async function requireAdminSession(): Promise<
  { ok: true; session: StaffSession } | { ok: false; status: number; error: string }
> {
  const session = await getStaffSession();
  if (!session) {
    return { ok: false, status: 401, error: "Authentication required." };
  }
  if (session.role !== "admin") {
    return { ok: false, status: 403, error: "Admin access required." };
  }
  return { ok: true, session };
}
