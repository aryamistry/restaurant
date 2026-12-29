"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ShoppingBag, Utensils } from "lucide-react";
import type { Category, MenuItem } from "@/types/database";
import type { CustomerOrderStatusResponse } from "@/lib/customer-data";
import { MAX_ITEM_QTY } from "@/lib/constants";
import { formatPaise } from "@/lib/format";
import { MenuItemCard } from "./MenuItemCard";
import { CartDrawer, type CartEntry } from "./CartDrawer";
import { OrderTracker } from "./OrderTracker";

function makeRequestId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export function CustomerOrderClient({
  qrToken,
  tableNumber,
  categories,
  initialItems,
  initialStatus,
  gstTotalPercent,
  gstHalfPercent,
}: {
  qrToken: string;
  tableNumber: number;
  categories: Category[];
  initialItems: MenuItem[];
  initialStatus: CustomerOrderStatusResponse;
  gstTotalPercent: string;
  gstHalfPercent: string;
}) {
  const [items] = useState<MenuItem[]>(initialItems);
  const [statusData, setStatusData] = useState<CustomerOrderStatusResponse>(initialStatus);
  const [cart, setCart] = useState<Map<string, CartEntry>>(new Map());
  const [cartOpen, setCartOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"menu" | "tracker">(
    initialStatus.state === "no_order" ? "menu" : "tracker",
  );
  const pendingRequestIdRef = useRef<string | null>(null);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch(`/api/t/${encodeURIComponent(qrToken)}/status`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as CustomerOrderStatusResponse;
      setStatusData(data);
    } catch {
      // Transient polling failure; retry on next interval.
    }
  }, [qrToken]);

  useEffect(() => {
    const shouldPoll =
      statusData.state === "pending" ||
      statusData.state === "active" ||
      statusData.state === "paid";
    if (!shouldPoll) return;
    const timer = setInterval(fetchStatus, 4000);
    return () => clearInterval(timer);
  }, [statusData.state, fetchStatus]);

  const canAddItems =
    statusData.state === "no_order" ||
    statusData.state === "paid" ||
    (statusData.state === "active" && statusData.order?.status === "open");

  const entries = useMemo(() => Array.from(cart.values()), [cart]);
  const totalCount = useMemo(
    () => entries.reduce((sum, e) => sum + e.quantity, 0),
    [entries],
  );
  const subtotalPaise = useMemo(
    () => entries.reduce((sum, e) => sum + e.item.price_paise * e.quantity, 0),
    [entries],
  );

  const itemsByCategory = useMemo(() => {
    const grouped = new Map<string, MenuItem[]>();
    for (const item of items) {
      const list = grouped.get(item.category_id) ?? [];
      list.push(item);
      grouped.set(item.category_id, list);
    }
    return categories
      .map((cat) => ({ category: cat, items: grouped.get(cat.id) ?? [] }))
      .filter((g) => g.items.length > 0);
  }, [categories, items]);

  const addToCart = (item: MenuItem) => {
    if (!canAddItems || !item.available) return;
    setSubmitError(null);
    pendingRequestIdRef.current = null;
    setCart((prev) => {
      const next = new Map(prev);
      const existing = next.get(item.id);
      const qty = existing ? Math.min(MAX_ITEM_QTY, existing.quantity + 1) : 1;
      next.set(item.id, { item, quantity: qty, note: existing?.note ?? "" });
      return next;
    });
  };

  const updateQty = (menuItemId: string, delta: number) => {
    setSubmitError(null);
    pendingRequestIdRef.current = null;
    setCart((prev) => {
      const next = new Map(prev);
      const existing = next.get(menuItemId);
      if (!existing) return prev;
      const newQty = existing.quantity + delta;
      if (newQty <= 0) {
        next.delete(menuItemId);
      } else {
        next.set(menuItemId, {
          ...existing,
          quantity: Math.min(MAX_ITEM_QTY, newQty),
        });
      }
      return next;
    });
  };

  const updateNote = (menuItemId: string, note: string) => {
    pendingRequestIdRef.current = null;
    setCart((prev) => {
      const next = new Map(prev);
      const existing = next.get(menuItemId);
      if (!existing) return prev;
      next.set(menuItemId, { ...existing, note });
      return next;
    });
  };

  const removeFromCart = (menuItemId: string) => {
    pendingRequestIdRef.current = null;
    setCart((prev) => {
      const next = new Map(prev);
      next.delete(menuItemId);
      return next;
    });
  };

  const handlePlaceOrder = async () => {
    if (submitting || entries.length === 0) return;
    setSubmitting(true);
    setSubmitError(null);
    setSuccessMessage(null);

    if (!pendingRequestIdRef.current) {
      pendingRequestIdRef.current = makeRequestId();
    }

    try {
      const res = await fetch(`/api/t/${encodeURIComponent(qrToken)}/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestId: pendingRequestIdRef.current,
          items: entries.map((e) => ({
            menuItemId: e.item.id,
            quantity: e.quantity,
            note: e.note.trim(),
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        // Non-network error: reset idempotency key so user can edit and resubmit cleanly
        pendingRequestIdRef.current = null;
        setSubmitError(data.error || "Could not place your order.");
        return;
      }

      pendingRequestIdRef.current = null;
      setCart(new Map());
      setCartOpen(false);
      setSuccessMessage(
        data.kot_status === "held"
          ? `Order received (KOT #${data.kot_no}). Waiting for staff confirmation.`
          : `Sent to kitchen (KOT #${data.kot_no}).`,
      );
      await fetchStatus();
      setViewMode("tracker");
    } catch {
      // Keep pendingRequestIdRef so a retry cannot create a duplicate KOT
      setSubmitError("Network error. Tap Place Order again to safely retry.");
    } finally {
      setSubmitting(false);
    }
  };

  const hasOrderView = statusData.state !== "no_order";

  return (
    <div className="min-h-screen bg-[var(--cust-bg)] text-[var(--cust-text)] pb-28">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-[var(--cust-bg)]/95 backdrop-blur border-b border-[var(--cust-border)]">
        <div className="max-w-lg mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-[var(--cust-accent)] text-white flex items-center justify-center shrink-0">
              <Utensils className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold leading-tight truncate">
                SpiceCraft Bistro
              </div>
              <div className="text-xs text-[var(--cust-muted)]">
                Welcome · Table {String(tableNumber).padStart(2, "0")}
              </div>
            </div>
          </div>

          <span className="shrink-0 rounded-full border border-[var(--cust-border)] bg-[var(--cust-surface)] px-3 py-1 text-xs font-semibold text-[var(--cust-text)]">
            Table {String(tableNumber).padStart(2, "0")}
          </span>
        </div>

        {hasOrderView && (
          <div className="max-w-lg mx-auto px-4 pb-2.5 flex gap-2">
            <button
              type="button"
              onClick={() => setViewMode("tracker")}
              className={`flex-1 rounded-xl py-2 text-xs font-semibold transition-colors ${
                viewMode === "tracker"
                  ? "bg-[var(--cust-text)] text-white"
                  : "bg-[var(--cust-surface)] border border-[var(--cust-border)] text-[var(--cust-muted)]"
              }`}
            >
              Order Status
            </button>
            <button
              type="button"
              onClick={() => setViewMode("menu")}
              className={`flex-1 rounded-xl py-2 text-xs font-semibold transition-colors ${
                viewMode === "menu"
                  ? "bg-[var(--cust-text)] text-white"
                  : "bg-[var(--cust-surface)] border border-[var(--cust-border)] text-[var(--cust-muted)]"
              }`}
            >
              Menu
            </button>
          </div>
        )}
      </header>

      <main className="max-w-lg mx-auto px-4 py-4 space-y-5">
        {successMessage && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
            {successMessage}
          </div>
        )}

        {hasOrderView && viewMode === "tracker" ? (
          <OrderTracker
            statusData={statusData}
            gstHalfPercent={gstHalfPercent}
            onAddMore={() => setViewMode("menu")}
            onStartNewOrder={() => {
              setSuccessMessage(null);
              setViewMode("menu");
            }}
          />
        ) : (
          <div className="space-y-6">
            {!canAddItems && statusData.state === "pending" && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                Your first order is waiting for staff confirmation. Once confirmed, you
                can add more items.
              </div>
            )}
            {!canAddItems && statusData.state === "active" && statusData.order?.status === "billed" && (
              <div className="rounded-2xl border border-purple-200 bg-purple-50 px-4 py-3 text-xs text-purple-900">
                This table has already been billed. Please ask staff to add more items.
              </div>
            )}
            {!canAddItems && statusData.state === "rejected" && (
              <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900">
                Your request for this table was declined. Please ask staff for help.
              </div>
            )}

            {itemsByCategory.length === 0 ? (
              <p className="text-sm text-[var(--cust-muted)] text-center py-12">
                No menu items are currently available.
              </p>
            ) : (
              itemsByCategory.map(({ category, items: catItems }) => (
                <section key={category.id} className="space-y-2.5">
                  <h2 className="text-base font-bold text-[var(--cust-text)] px-0.5">
                    {category.name}
                  </h2>
                  <div className="space-y-2.5">
                    {catItems.map((item) => (
                      <MenuItemCard
                        key={item.id}
                        item={item}
                        quantity={cart.get(item.id)?.quantity ?? 0}
                        disabled={!canAddItems}
                        onAdd={() => addToCart(item)}
                        onIncrement={() => updateQty(item.id, 1)}
                        onDecrement={() => updateQty(item.id, -1)}
                      />
                    ))}
                  </div>
                </section>
              ))
            )}
          </div>
        )}
      </main>

      {/* Sticky cart bar */}
      {totalCount > 0 && canAddItems && (
        <div className="fixed inset-x-0 bottom-0 z-40 p-4 pointer-events-none">
          <div className="max-w-lg mx-auto pointer-events-auto">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="w-full flex items-center justify-between rounded-2xl bg-[var(--cust-accent)] hover:bg-[var(--cust-accent-hover)] text-white px-5 py-3.5 shadow-lg transition-colors"
            >
              <span className="inline-flex items-center gap-2 text-sm font-semibold">
                <ShoppingBag className="w-4 h-4" />
                {totalCount} {totalCount === 1 ? "item" : "items"} in cart
              </span>
              <span className="text-sm font-bold">
                View Cart · {formatPaise(subtotalPaise)}
              </span>
            </button>
          </div>
        </div>
      )}

      <CartDrawer
        open={cartOpen}
        entries={entries}
        submitting={submitting}
        error={submitError}
        gstTotalPercent={gstTotalPercent}
        onClose={() => setCartOpen(false)}
        onUpdateQty={updateQty}
        onUpdateNote={updateNote}
        onRemove={removeFromCart}
        onSubmit={handlePlaceOrder}
      />
    </div>
  );
}
