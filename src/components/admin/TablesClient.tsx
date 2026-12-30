"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Loader2,
  Plus,
  RefreshCw,
} from "lucide-react";
import type { AdminTableView } from "@/app/api/admin/tables/route";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { TableCard } from "./TableCard";
import { TableQrModal } from "./TableQrModal";
import { Modal } from "@/components/shared/Modal";
import { LoadingState } from "@/components/shared/LoadingState";
import { EmptyState } from "@/components/shared/EmptyState";

export function TablesClient({ canCreate }: { canCreate: boolean }) {
  const [tables, setTables] = useState<AdminTableView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyDeviceId, setBusyDeviceId] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [newNumber, setNewNumber] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [qrTableId, setQrTableId] = useState<string | null>(null);

  const loadTables = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/tables", { cache: "no-store" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setError(err.error || "Failed to load tables.");
        return;
      }
      const data = await res.json();
      setTables(data.tables ?? []);
      setError(null);
    } catch {
      setError("Network error while loading tables.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTables();
    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel("admin-tables-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () =>
        void loadTables(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "order_devices" },
        () => void loadTables(),
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "kots" }, () =>
        void loadTables(),
      )
      .subscribe();

    const poll = setInterval(() => void loadTables(), 5000);
    return () => {
      clearInterval(poll);
      void supabase.removeChannel(channel);
    };
  }, [loadTables]);

  const handleDeviceAction = async (deviceId: string, action: "confirm" | "reject") => {
    setBusyDeviceId(deviceId);
    setError(null);
    try {
      const res = await fetch(`/api/admin/devices/${deviceId}/${action}`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || `Could not ${action} request.`);
      }
      await loadTables();
    } catch {
      setError(`Network error while trying to ${action}.`);
    } finally {
      setBusyDeviceId(null);
    }
  };

  const handleCreateTable = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(newNumber);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 999) {
      setCreateError("Enter a whole number between 1 and 999.");
      return;
    }
    setCreating(true);
    setCreateError(null);
    try {
      const res = await fetch("/api/admin/tables", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ number: parsed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCreateError(data.error || "Could not create table.");
        return;
      }
      setNewNumber("");
      setCreateOpen(false);
      await loadTables();
    } catch {
      setCreateError("Network error while creating table.");
    } finally {
      setCreating(false);
    }
  };

  const pendingTotal = tables.reduce(
    (sum, t) => sum + t.pendingConfirmations.length,
    0,
  );
  const pendingItems = tables.flatMap((t) =>
    t.pendingConfirmations.map((req) => ({ tableNumber: t.number, ...req })),
  );
  // Read from the live list, so a new link reloads an open QR popup.
  const qrTable = tables.find((t) => t.id === qrTableId);
  const occupiedCount = tables.filter((t) => t.status === "Occupied").length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Tables</h1>
          <p className="text-xs text-[var(--admin-muted)] mt-0.5">
            {occupiedCount} occupied · {tables.length - occupiedCount} available
            {pendingTotal > 0 ? ` · ${pendingTotal} pending confirmation` : ""}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadTables()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--admin-border)] bg-white px-3 py-2 text-xs font-medium hover:bg-slate-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
          {canCreate && (
            <button
              type="button"
              onClick={() => {
                setCreateError(null);
                setCreateOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--admin-accent)] hover:bg-[var(--admin-accent-hover)] text-white px-3.5 py-2 text-xs font-semibold"
            >
              <Plus className="w-4 h-4" />
              Add Table
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {pendingItems.length > 0 && (
        <section className="rounded-2xl border border-amber-300 bg-amber-50 p-4 space-y-3">
          <div className="text-sm font-semibold text-amber-950">
            Pending Confirmations ({pendingItems.length}) — Confirm to send held KOTs to
            the kitchen
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pendingItems.map((req) => (
              <div
                key={req.deviceId}
                className="rounded-xl border border-amber-200 bg-white p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-slate-900">
                    Table {String(req.tableNumber).padStart(2, "0")}
                  </span>
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-900">
                    Held
                  </span>
                </div>
                {req.heldKots.map((kot) => (
                  <div key={kot.id} className="text-xs text-slate-700 space-y-0.5">
                    <div className="font-semibold">KOT #{kot.kotNo}</div>
                    {kot.items.map((it) => (
                      <div key={it.id}>
                        {it.quantity}× {it.name}
                        {it.note ? ` — "${it.note}"` : ""}
                      </div>
                    ))}
                  </div>
                ))}
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busyDeviceId === req.deviceId}
                    onClick={() => void handleDeviceAction(req.deviceId, "confirm")}
                    className="flex-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white py-1.5 text-xs font-semibold disabled:opacity-50"
                  >
                    Confirm &amp; Send to Kitchen
                  </button>
                  <button
                    type="button"
                    disabled={busyDeviceId === req.deviceId}
                    onClick={() => void handleDeviceAction(req.deviceId, "reject")}
                    className="rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-700 px-3 py-1.5 text-xs font-medium disabled:opacity-50"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {loading ? (
        <LoadingState label="Loading tables..." />
      ) : tables.length === 0 ? (
        <EmptyState
          title="No tables yet"
          description={
            canCreate
              ? "Create your first dining table to generate its QR code."
              : "Ask an admin to add the first dining table."
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {tables.map((table) => (
            <TableCard
              key={table.id}
              table={table}
              busyDeviceId={busyDeviceId}
              onConfirmDevice={(id) => void handleDeviceAction(id, "confirm")}
              onRejectDevice={(id) => void handleDeviceAction(id, "reject")}
              onOpenQr={(t) => setQrTableId(t.id)}
            />
          ))}
        </div>
      )}

      {/* Create Table Modal */}
      <Modal
        open={createOpen}
        title="Add Dining Table"
        description="A unique random QR token is generated automatically."
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={handleCreateTable} className="space-y-4">
          <div>
            <label
              htmlFor="table-number"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Table number
            </label>
            <input
              id="table-number"
              type="number"
              min={1}
              max={999}
              required
              value={newNumber}
              onChange={(e) => setNewNumber(e.target.value)}
              placeholder="9"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>
          {createError && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {createError}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white px-4 py-2 text-sm font-semibold disabled:opacity-50"
            >
              {creating && <Loader2 className="w-4 h-4 animate-spin" />}
              Create Table
            </button>
          </div>
        </form>
      </Modal>

      <TableQrModal
        tableId={qrTable?.id ?? null}
        qrToken={qrTable?.qrToken}
        onClose={() => setQrTableId(null)}
      />
    </div>
  );
}
