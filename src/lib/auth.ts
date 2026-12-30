import { cache } from "react";
import { redirect } from "next/navigation";
import { homeForRole } from "./roles";
import { INACTIVE_STAFF_MESSAGE } from "./staff";
import { createSupabaseServerClient } from "./supabase/server";
import type { StaffRole } from "@/types/database";

export interface StaffSession {
  userId: string;
  email: string;
  name: string;
  role: StaffRole;
}

export type StaffAccess =
  | { state: "active"; session: StaffSession }
  | { state: "inactive" }
  | { state: "none" };

/** Cached per page render, so a layout and its page share one lookup. */
export const getStaffAccess = cache(async (): Promise<StaffAccess> => {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();

  if (userErr || !user) return { state: "none" };

  const { data: profile, error: profErr } = await supabase
    .from("staff_profiles")
    .select("user_id, name, role, active")
    .eq("user_id", user.id)
    .maybeSingle();

  if (profErr || !profile) return { state: "none" };
  if (!profile.active) return { state: "inactive" };

  return {
    state: "active",
    session: {
      userId: profile.user_id,
      email: user.email ?? "",
      name: profile.name,
      role: profile.role as StaffRole,
    },
  };
});

/** Null for anyone who is not active staff. */
export async function getStaffSession(): Promise<StaffSession | null> {
  const access = await getStaffAccess();
  return access.state === "active" ? access.session : null;
}

export type RoleCheck =
  | { ok: true; session: StaffSession }
  | { ok: false; status: number; error: string };

/** For API routes: the signed-in staff member must have one of these roles. */
export async function requireRole(...roles: StaffRole[]): Promise<RoleCheck> {
  const access = await getStaffAccess();
  if (access.state === "inactive") {
    return { ok: false, status: 403, error: INACTIVE_STAFF_MESSAGE };
  }
  if (access.state === "none") {
    return { ok: false, status: 401, error: "Authentication required." };
  }
  const { session } = access;
  if (!roles.includes(session.role)) {
    const error =
      roles.length === 1 && roles[0] === "admin"
        ? "Admin access required."
        : "Your role does not have access to this.";
    return { ok: false, status: 403, error };
  }
  return { ok: true, session };
}

export async function requireAdminSession(): Promise<RoleCheck> {
  return requireRole("admin");
}

/**
 * For pages: like requireRole, but sends people to a screen they can open.
 * Every admin page needs its own call, because a layout does not run again
 * when someone moves between the pages inside it.
 */
export async function requirePageRole(
  path: string,
  ...roles: StaffRole[]
): Promise<StaffSession> {
  const session = await getStaffSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(path)}`);
  if (!roles.includes(session.role)) redirect(homeForRole(session.role));
  return session;
}
