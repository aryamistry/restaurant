import type { StaffRole } from "@/types/database";

/** Shared by server and browser code. Access itself is enforced on the server. */
export const STAFF_ROLES: readonly StaffRole[] = ["admin", "waiter", "kitchen"];

export const ROLE_LABEL: Record<StaffRole, string> = {
  admin: "Admin",
  waiter: "Waiter",
  kitchen: "Kitchen",
};

const HOME: Record<StaffRole, string> = {
  admin: "/admin",
  waiter: "/admin/tables",
  kitchen: "/kitchen",
};

const SECTIONS: Record<StaffRole, readonly string[]> = {
  admin: ["/admin", "/kitchen"],
  waiter: ["/admin/tables", "/admin/orders", "/admin/billing"],
  kitchen: ["/kitchen"],
};

export function isStaffRole(value: unknown): value is StaffRole {
  return STAFF_ROLES.some((role) => role === value);
}

export function homeForRole(role: StaffRole): string {
  return HOME[role];
}

export function canOpenPath(role: StaffRole, pathname: string): boolean {
  return SECTIONS[role].some(
    (section) => pathname === section || pathname.startsWith(`${section}/`),
  );
}

/** Where to go after login: `next` when it is ours and the role can open it. */
export function landingPath(role: StaffRole, next?: string | null): string {
  if (typeof next === "string" && next.startsWith("/")) {
    try {
      // Resolving first defuses "//other.site", "/\other.site" and "/kitchen/../admin".
      const base = "http://internal.invalid";
      const url = new URL(next, base);
      if (url.origin === base && canOpenPath(role, url.pathname)) {
        return url.pathname + url.search;
      }
    } catch {
      // Not a usable path; fall through to the role's own screen.
    }
  }
  return homeForRole(role);
}
