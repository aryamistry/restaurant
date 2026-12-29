"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { Search, ShoppingBag, Utensils, X } from "lucide-react";
import type { Category, MenuItem } from "@/types/database";
import type { CustomerOrderStatusResponse } from "@/lib/customer-data";
import type { MascotState } from "@/lib/mascots";
import { MAX_ITEM_QTY } from "@/lib/constants";
import { formatPaise } from "@/lib/format";
import { MenuItemCard } from "./MenuItemCard";
import { CartDrawer, type CartEntry } from "./CartDrawer";
import { OrderTracker } from "./OrderTracker";
import { Mascot } from "./Mascot";
import { EmptyState } from "@/components/shared/EmptyState";

function makeRequestId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function getMascotCopy(state: MascotState, tableNumber: number): string {
  const padded = String(tableNumber).padStart(2, "0");
  switch (state) {
    case "just_scanned":
      return `Welcome to Table ${padded}! Pick your favourites below.`;
    case "browsing":
      return "Looking tasty! Tap Add to build your order.";
    case "order_placed":
      return "Order received! Waiting for staff to confirm.";
    case "preparing":
      return "The kitchen is cooking up your order!";
    case "ready":
      return "Your food is ready and on its way!";
    case "paid":
      return "Thank you for dining with us! Payment received.";
    default:
      return `Table ${padded} is all set. Ready when you are!`;
  }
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
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("all");
  const [justScanned, setJustScanned] = useState(initialStatus.state === "no_order");
  const pendingRequestIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!justScanned) return;
    const t = setTimeout(() => setJustScanned(false), 1800);
    return () => clearTimeout(t);
  }, [justScanned]);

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

  // Derive live mascot animation state from PRD 7.1
  const mascotState: MascotState = useMemo(() => {
    if (statusData.state === "paid" || statusData.order?.status === "paid") return "paid";
    if (statusData.state === "active" && statusData.order) {
      const kots = statusData.order.kots.filter((k) => k.status !== "cancelled");
      if (kots.some((k) => k.status === "ready")) return "ready";
      if (kots.some((k) => k.status === "accepted" || k.status === "preparing")) {
        return "preparing";
      }
      if (kots.length > 0 && kots.every((k) => k.status === "served")) return "ready";
      return "order_placed";
    }
    if (statusData.state === "pending") return "order_placed";
    if (totalCount > 0 || searchQuery.trim().length > 0 || selectedCategoryId !== "all") {
      return "browsing";
    }
    if (justScanned) return "just_scanned";
    return "no_order";
  }, [statusData, totalCount, searchQuery, selectedCategoryId, justScanned]);

  const itemsByCategory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = items.filter((item) => {
      if (selectedCategoryId !== "all" && item.category_id !== selectedCategoryId) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });

    const grouped = new Map<string, MenuItem[]>();
    for (const item of filtered) {
      const list = grouped.get(item.category_id) ?? [];
      list.push(item);
      grouped.set(item.category_id, list);
    }
    return categories
      .map((cat) => ({ category: cat, items: grouped.get(cat.id) ?? [] }))
      .filter((g) => g.items.length > 0);
  }, [categories, items, searchQuery, selectedCategoryId]);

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
      setSubmitError("Network error. Tap Place Order again to safely retry.");
    } finally {
      setSubmitting(false);
    }
  };

  const hasOrderView = statusData.state !== "no_order";

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[var(--cust-bg)] text-[var(--cust-text)] pb-28">
        {/* Header */}
        <header className="sticky top-0 z-30 bg-[var(--cust-bg)]/95 backdrop-blur border-b border-[var(--cust-border)]">
          <div className="max-w-lg mx-auto px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-9 w-9 rounded-xl bg-[var(--cust-accent)] text-white flex items-center justify-center shrink-0">
                <Utensils className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold leading-tight truncate">
                  SpiceCraft Bistro
                </div>
                <div className="text-xs text-[var(--cust-muted)]">
                  Table {String(tableNumber).padStart(2, "0")}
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

        <main className="max-w-lg mx-auto px-4 py-4 space-y-4">
          {/* Mascot greeting card */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="flex items-center gap-3.5 rounded-2xl border border-[var(--cust-border)] bg-[var(--cust-surface)] px-4 py-3 shadow-[0_1px_2px_rgba(44,30,22,0.04)]"
          >
            <Mascot tableNumber={tableNumber} state={mascotState} size={60} />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[var(--cust-accent)]">
                Table {String(tableNumber).padStart(2, "0")} Host
              </div>
              <p className="text-sm font-medium text-[var(--cust-text)] leading-snug">
                {getMascotCopy(mascotState, tableNumber)}
              </p>
            </div>
          </motion.div>

          <AnimatePresence mode="wait">
            {successMessage && (
              <motion.div
                key="success-banner"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900"
              >
                {successMessage}
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence mode="wait">
            {hasOrderView && viewMode === "tracker" ? (
              <motion.div
                key="tracker-view"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
              >
                <OrderTracker
                  statusData={statusData}
                  gstHalfPercent={gstHalfPercent}
                  onAddMore={() => setViewMode("menu")}
                  onStartNewOrder={() => {
                    setSuccessMessage(null);
                    setViewMode("menu");
                  }}
                />
              </motion.div>
            ) : (
              <motion.div
                key="menu-view"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="space-y-4"
              >
                {!canAddItems && statusData.state === "pending" && (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                    Your first order is waiting for staff confirmation. Once confirmed,
                    you can add more items.
                  </div>
                )}
                {!canAddItems &&
                  statusData.state === "active" &&
                  statusData.order?.status === "billed" && (
                    <div className="rounded-2xl border border-purple-200 bg-purple-50 px-4 py-3 text-xs text-purple-900">
                      This table has already been billed. Please ask staff to add more
                      items.
                    </div>
                  )}
                {!canAddItems && statusData.state === "rejected" && (
                  <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900">
                    Your request for this table was declined. Please ask staff for help.
                  </div>
                )}

                {/* Search & category filter */}
                <div className="space-y-2.5">
                  <div className="relative">
                    <Search className="w-4 h-4 text-[var(--cust-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search dishes..."
                      className="w-full rounded-2xl border border-[var(--cust-border)] bg-[var(--cust-surface)] pl-10 pr-9 py-2.5 text-sm text-[var(--cust-text)] placeholder:text-[var(--cust-muted)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--cust-accent)]/30"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        aria-label="Clear search"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--cust-muted)] hover:text-[var(--cust-text)]"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    <button
                      type="button"
                      onClick={() => setSelectedCategoryId("all")}
                      className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors ${
                        selectedCategoryId === "all"
                          ? "bg-[var(--cust-accent)] text-white border-[var(--cust-accent)]"
                          : "bg-[var(--cust-surface)] text-[var(--cust-muted)] border-[var(--cust-border)]"
                      }`}
                    >
                      All
                    </button>
                    {categories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategoryId(cat.id)}
                        className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors ${
                          selectedCategoryId === cat.id
                            ? "bg-[var(--cust-accent)] text-white border-[var(--cust-accent)]"
                            : "bg-[var(--cust-surface)] text-[var(--cust-muted)] border-[var(--cust-border)]"
                        }`}
                      >
                        {cat.name}
                      </button>
                    ))}
                  </div>
                </div>

                {itemsByCategory.length === 0 ? (
                  <EmptyState
                    title="No matching dishes"
                    description="Try clearing your search or choosing another category."
                    action={
                      (searchQuery || selectedCategoryId !== "all") && (
                        <button
                          type="button"
                          onClick={() => {
                            setSearchQuery("");
                            setSelectedCategoryId("all");
                          }}
                          className="rounded-full border border-[var(--cust-border)] bg-white px-4 py-1.5 text-xs font-semibold text-[var(--cust-text)]"
                        >
                          Clear filters
                        </button>
                      )
                    }
                  />
                ) : (
                  <div className="space-y-6">
                    {itemsByCategory.map(({ category, items: catItems }) => (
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
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {/* Sticky cart bar */}
        <AnimatePresence>
          {totalCount > 0 && canAddItems && (
            <motion.div
              initial={{ y: 80, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 80, opacity: 0 }}
              transition={{ type: "spring", stiffness: 360, damping: 32 }}
              className="fixed inset-x-0 bottom-0 z-40 p-4 pointer-events-none"
            >
              <div className="max-w-lg mx-auto pointer-events-auto">
                <button
                  type="button"
                  onClick={() => setCartOpen(true)}
                  className="w-full flex items-center justify-between rounded-2xl bg-[var(--cust-accent)] hover:bg-[var(--cust-accent-hover)] text-white px-5 py-3.5 shadow-lg transition-colors active:scale-[0.99]"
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
            </motion.div>
          )}
        </AnimatePresence>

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
    </MotionConfig>
  );
}
