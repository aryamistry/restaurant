"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  UserCheck,
  UserX,
} from "lucide-react";
import type { StaffRole } from "@/types/database";
import { formatIstDateTime } from "@/lib/format";
import { ROLE_LABEL, STAFF_ROLES } from "@/lib/roles";
import { MIN_PASSWORD_LENGTH, type StaffView } from "@/lib/staff";
import { ConfirmationDialog } from "@/components/shared/ConfirmationDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { LoadingState } from "@/components/shared/LoadingState";
import { Modal } from "@/components/shared/Modal";

type FormState =
  | { mode: "add" }
  | { mode: "edit"; staff: StaffView }
  | { mode: "password"; staff: StaffView };

type Confirm = { action: "role" | "deactivate" | "delete"; staff: StaffView };

const INPUT_CLASS =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 disabled:bg-slate-50 disabled:text-slate-500";
const ACTION_CLASS =
  "inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50";

export function StaffClient() {
  const router = useRouter();
  const [staff, setStaff] = useState<StaffView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState<FormState | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<StaffRole>("waiter");
  const [confirm, setConfirm] = useState<Confirm | null>(null);

  const loadStaff = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/staff", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Failed to load staff.");
        return;
      }
      setStaff(data.staff ?? []);
    } catch {
      setError("Network error while loading staff.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStaff();
  }, [loadStaff]);

  const openForm = (next: FormState) => {
    const current = next.mode === "add" ? null : next.staff;
    setName(current?.name ?? "");
    setEmail("");
    setPassword("");
    setRole(current?.role ?? "waiter");
    setFormError(null);
    setNotice(null);
    setError(null);
    setForm(next);
  };

  const closeForm = () => {
    setPassword("");
    setForm(null);
  };

  /** Returns an error message, or null when the change was saved. */
  const send = async (
    url: string,
    method: string,
    success: string,
    body?: object,
  ): Promise<string | null> => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(url, {
        method,
        ...(body && {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return data.error || "Could not save the change.";
      setNotice(success);
      await loadStaff();
      return null;
    } catch {
      return "Network error. Please try again.";
    } finally {
      setBusy(false);
    }
  };

  const saveEdit = async (target: StaffView) => {
    const problem = await send(
      `/api/admin/staff/${target.userId}`,
      "PATCH",
      `${name.trim()} updated.`,
      { name, ...(role !== target.role && { role }) },
    );
    setConfirm(null);
    if (problem) {
      setFormError(problem);
      return;
    }
    closeForm();
    // The header shows the signed-in admin's own name.
    if (target.isSelf) router.refresh();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form || busy) return;
    setFormError(null);

    if (form.mode === "edit") {
      if (role !== form.staff.role) {
        setConfirm({ action: "role", staff: form.staff });
        return;
      }
      await saveEdit(form.staff);
      return;
    }

    const problem =
      form.mode === "add"
        ? await send("/api/admin/staff", "POST", `${name.trim()} added.`, {
            name,
            email,
            password,
            role,
          })
        : await send(
            `/api/admin/staff/${form.staff.userId}/password`,
            "POST",
            `Password reset for ${form.staff.name}.`,
            { password },
          );
    if (problem) setFormError(problem);
    else closeForm();
  };

  const handleConfirm = async () => {
    if (!confirm) return;
    const target = confirm.staff;
    if (confirm.action === "role") {
      await saveEdit(target);
      return;
    }
    const problem =
      confirm.action === "delete"
        ? await send(`/api/admin/staff/${target.userId}`, "DELETE", `${target.name} deleted.`)
        : await send(
            `/api/admin/staff/${target.userId}`,
            "PATCH",
            `${target.name} deactivated.`,
            { active: false },
          );
    setConfirm(null);
    if (problem) setError(problem);
  };

  const reactivate = async (target: StaffView) => {
    const problem = await send(
      `/api/admin/staff/${target.userId}`,
      "PATCH",
      `${target.name} reactivated.`,
      { active: true },
    );
    if (problem) setError(problem);
  };

  const confirmText = confirm
    ? {
        role: {
          title: "Change role?",
          message: `Change ${confirm.staff.name} from ${ROLE_LABEL[confirm.staff.role]} to ${ROLE_LABEL[role]}? Their access changes straight away.`,
          label: "Change role",
        },
        deactivate: {
          title: "Deactivate staff member?",
          message: `${confirm.staff.name} will lose access straight away. You can reactivate them later.`,
          label: "Deactivate",
        },
        delete: {
          title: "Delete staff member?",
          message: `Delete ${confirm.staff.name} (${confirm.staff.email}) and their login? This cannot be undone.`,
          label: "Delete",
        },
      }[confirm.action]
    : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Staff</h1>
          <p className="text-xs text-[var(--admin-muted)] mt-0.5">
            Add staff and choose what they can open. Changes apply straight away.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openForm({ mode: "add" })}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--admin-accent)] hover:bg-[var(--admin-accent-hover)] text-white px-3.5 py-2 text-xs font-semibold"
        >
          <Plus className="w-4 h-4" />
          Add Staff
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900"
        >
          {notice}
        </div>
      )}

      {loading ? (
        <LoadingState label="Loading staff..." />
      ) : staff.length === 0 ? (
        <EmptyState title="No staff to show" />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[var(--admin-border)] bg-white shadow-sm">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-[var(--admin-border)] text-xs text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Email</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Created (IST)</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {staff.map((s) => (
                <tr key={s.userId} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {s.name}
                    {s.isSelf && <span className="ml-1.5 text-xs text-slate-500">(you)</span>}
                  </td>
                  <td className="px-4 py-3 text-slate-700">{s.email || "—"}</td>
                  <td className="px-4 py-3 text-slate-700">{ROLE_LABEL[s.role]}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                        s.active
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                          : "border-slate-200 bg-slate-100 text-slate-600"
                      }`}
                    >
                      {s.active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                    {formatIstDateTime(s.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => openForm({ mode: "edit", staff: s })}
                        className={ACTION_CLASS}
                      >
                        <Pencil className="w-3 h-3" />
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => openForm({ mode: "password", staff: s })}
                        className={ACTION_CLASS}
                      >
                        <KeyRound className="w-3 h-3" />
                        Reset password
                      </button>
                      {!s.isSelf && (
                        <>
                          {s.active ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setConfirm({ action: "deactivate", staff: s })}
                              className={ACTION_CLASS}
                            >
                              <UserX className="w-3 h-3" />
                              Deactivate
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void reactivate(s)}
                              className={ACTION_CLASS}
                            >
                              <UserCheck className="w-3 h-3" />
                              Reactivate
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setConfirm({ action: "delete", staff: s })}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                          >
                            <Trash2 className="w-3 h-3" />
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={form !== null}
        title={
          form?.mode === "add"
            ? "Add Staff"
            : form?.mode === "edit"
              ? `Edit ${form.staff.name}`
              : `Reset password for ${form?.staff.name ?? ""}`
        }
        description={
          form?.mode === "edit" && form.staff.isSelf
            ? "You cannot change your own role."
            : form?.mode === "password"
              ? "Share the new password with them privately. It is not shown again."
              : undefined
        }
        onClose={busy ? () => {} : closeForm}
      >
        <form onSubmit={handleSubmit} className="space-y-3">
          {form?.mode !== "password" && (
            <div>
              <label htmlFor="staff-name" className="block text-xs font-medium text-slate-700 mb-1">
                Name
              </label>
              <input
                id="staff-name"
                type="text"
                required
                maxLength={80}
                autoComplete="off"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          )}
          {form?.mode === "add" && (
            <div>
              <label htmlFor="staff-email" className="block text-xs font-medium text-slate-700 mb-1">
                Email
              </label>
              <input
                id="staff-email"
                type="email"
                required
                autoComplete="off"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          )}
          {form?.mode !== "edit" && (
            <div>
              <label
                htmlFor="staff-password"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                {form?.mode === "password" ? "New password" : "Password"} (at least{" "}
                {MIN_PASSWORD_LENGTH} characters)
              </label>
              <input
                id="staff-password"
                type="password"
                required
                minLength={MIN_PASSWORD_LENGTH}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          )}
          {form?.mode !== "password" && (
            <div>
              <label htmlFor="staff-role" className="block text-xs font-medium text-slate-700 mb-1">
                Role
              </label>
              <select
                id="staff-role"
                value={role}
                disabled={form?.mode === "edit" && form.staff.isSelf}
                onChange={(e) => setRole(e.target.value as StaffRole)}
                className={INPUT_CLASS}
              >
                {STAFF_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABEL[r]}
                  </option>
                ))}
              </select>
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2"
            >
              {formError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={busy}
              onClick={closeForm}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white px-4 py-2 text-sm font-semibold disabled:opacity-50"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              {form?.mode === "add"
                ? "Add Staff"
                : form?.mode === "password"
                  ? "Reset password"
                  : "Save"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        open={confirm !== null}
        title={confirmText?.title ?? ""}
        message={confirmText?.message ?? ""}
        confirmLabel={confirmText?.label}
        destructive={confirm?.action !== "role"}
        busy={busy}
        onConfirm={() => void handleConfirm()}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}
