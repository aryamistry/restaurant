import type { StaffRole } from "@/types/database";

export const MIN_PASSWORD_LENGTH = 8;
/** Supabase Auth hashes with bcrypt, which cannot use more than 72 bytes. */
const MAX_PASSWORD_BYTES = 72;

export const INACTIVE_STAFF_MESSAGE =
  "This account has been deactivated. Please ask an admin to reactivate it.";

export interface StaffView {
  userId: string;
  name: string;
  email: string;
  role: StaffRole;
  active: boolean;
  createdAt: string;
  isSelf: boolean;
}

type Checked = { ok: true; value: string } | { ok: false; error: string };

export function checkStaffName(value: unknown): Checked {
  const name = typeof value === "string" ? value.trim() : "";
  if (!name || name.length > 80) {
    return { ok: false, error: "Name must be 1 to 80 characters." };
  }
  return { ok: true, value: name };
}

export function checkStaffEmail(value: unknown): Checked {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[^\s@,;<>"]+@[^\s@.,;<>"]+(\.[^\s@.,;<>"]+)+$/.test(email)) {
    return { ok: false, error: "Enter a valid email address." };
  }
  return { ok: true, value: email };
}

export function checkStaffPassword(value: unknown): Checked {
  if (typeof value !== "string" || value.length < MIN_PASSWORD_LENGTH) {
    return {
      ok: false,
      error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
    };
  }
  if (new TextEncoder().encode(value).length > MAX_PASSWORD_BYTES) {
    return { ok: false, error: "Password is too long." };
  }
  return { ok: true, value };
}

export const LAST_ADMIN_MESSAGE = "There must always be at least one active admin.";
export const SELF_CHANGE_MESSAGE =
  "You cannot deactivate, delete or change the role of your own account.";

/** Turns the errors raised by the staff_profiles trigger into plain words. */
export function staffRuleError(message: string): string | null {
  if (message.includes("LAST_ACTIVE_ADMIN")) return LAST_ADMIN_MESSAGE;
  if (message.includes("CANNOT_CHANGE_SELF")) return SELF_CHANGE_MESSAGE;
  return null;
}
