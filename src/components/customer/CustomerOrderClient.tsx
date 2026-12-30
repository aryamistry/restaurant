"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, MotionConfig } from "framer-motion";
import { Info, Search } from "lucide-react";
import type { Category, KotStatus, MenuItem } from "@/types/database";
import type { CustomerOrderStatusResponse } from "@/lib/customer-data";
import { getMascotConfig } from "@/lib/mascots";
import { MAX_ITEM_QTY, QR_EXPIRED_MESSAGE } from "@/lib/constants";
import {
  CHEF_SPECIAL_ITEM_IDS,
  COMPANION_MINIMISED_KEY,
  welcomeSeenKey,
} from "@/lib/customer/config";
import { firstLine } from "@/lib/customer/dialogue";
import { getPairings, getPicks, toDishes, type Dish } from "@/lib/customer/recommend";
import { CartDrawer, type CartEntry } from "./CartDrawer";
import { CategoryNavigation, type FilterOption } from "./CategoryNavigation";
import { CustomerEmptyState } from "./CustomerEmptyState";
import { CustomerHeader } from "./CustomerHeader";
import { FloatingCartBar, type Flight } from "./FloatingCartBar";
import { FloatingMascot } from "./FloatingMascot";
import { FoodDetailSheet } from "./FoodDetailSheet";
import { FoodDiscoveryAccordion, type DiscoveryGroup } from "./FoodDiscoveryAccordion";
import { MenuHero } from "./MenuHero";
import { MenuItemCard } from "./MenuItemCard";
import { OrderSuccess, type PlacedOrder } from "./OrderSuccess";
import { OrderTracker } from "./OrderTracker";
import { QrExpired } from "./QrExpired";
import { RecommendationSheet, type AssistantView } from "./RecommendationSheet";
import { WelcomeExperience } from "./WelcomeExperience";
import { readStore, useFavourites, useMascotReaction, writeStore } from "./hooks";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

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
  const mascot = getMascotConfig(tableNumber);

  /* ---------- Order data (unchanged flow) ---------- */
  const [items, setItems] = useState<MenuItem[]>(initialItems);
  const [statusData, setStatusData] = useState<CustomerOrderStatusResponse>(initialStatus);
  const [cart, setCart] = useState<Map<string, CartEntry>>(new Map());
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"menu" | "tracker">(
    initialStatus.state === "no_order" ? "menu" : "tracker",
  );
  const pendingRequestIdRef = useRef<string | null>(null);
  // State updates too late to stop a second tap in the same frame; a ref doesn't.
  const submittingRef = useRef(false);

  /* ---------- Presentation ---------- */
  const [cartOpen, setCartOpen] = useState(false);
  const [placed, setPlaced] = useState<PlacedOrder | null>(null);
  const [awaitingOrder, setAwaitingOrder] = useState(false);
  const [failures, setFailures] = useState(0);
  // Set when the server no longer knows this link: the table was paid and moved on.
  const [expired, setExpired] = useState(false);
  const [filter, setFilter] = useState("all");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [welcome, setWelcome] = useState(initialStatus.state === "no_order");
  const [welcomeAlreadySeen, setWelcomeAlreadySeen] = useState(false);
  const [detail, setDetail] = useState<{ dish: Dish | null; open: boolean }>({ dish: null, open: false });
  const [assistant, setAssistant] = useState<{ open: boolean; view: AssistantView }>({ open: false, view: "home" });
  const [minimised, setMinimised] = useState(false);
  const [compact, setCompact] = useState(false);
  const [heroVisible, setHeroVisible] = useState(true);
  const [burst, setBurst] = useState(0);
  const [flights, setFlights] = useState<Flight[]>([]);
  const { ids: favouriteIds, toggle: toggleFavouriteId } = useFavourites();
  const { reaction, react } = useMascotReaction(mascot.number);

  const heroRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const cartRef = useRef(cart);
  const drinkSuggested = useRef(false);
  const flightSeq = useRef(0);
  useEffect(() => {
    cartRef.current = cart;
  });

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch(`/api/t/${encodeURIComponent(qrToken)}/status`, { cache: "no-store" });
      if (res.status === 404) {
        setExpired(true);
        return;
      }
      if (!res.ok) {
        setFailures((f) => f + 1);
        return;
      }
      const data = (await res.json()) as CustomerOrderStatusResponse;
      setFailures(0);
      // Identical polls keep the same object, so nothing re-renders or re-animates.
      setStatusData((prev) => (JSON.stringify(prev) === JSON.stringify(data) ? prev : data));
      if (data.state !== "no_order") setAwaitingOrder(false);
    } catch {
      // Transient polling failure; retry on next interval.
      setFailures((f) => f + 1);
    }
  }, [qrToken]);

  useEffect(() => {
    if (expired) return;
    const following =
      statusData.state === "pending" ||
      statusData.state === "active" ||
      statusData.state === "paid" ||
      awaitingOrder;
    // Someone only browsing still has to lose the menu once the table is paid.
    const timer = setInterval(fetchStatus, following ? 4000 : 15000);
    return () => clearInterval(timer);
  }, [statusData.state, awaitingOrder, expired, fetchStatus]);

  const refreshMenu = useCallback(async () => {
    try {
      const res = await fetch(`/api/t/${encodeURIComponent(qrToken)}/menu`, { cache: "no-store" });
      if (res.status === 404) {
        // The old link has no menu, but this device may still have a receipt.
        void fetchStatus();
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as { items: MenuItem[] };
      setItems(data.items);
    } catch {
      // Keep showing the menu we already have.
    }
  }, [qrToken, fetchStatus]);

  const canAddItems =
    statusData.state === "no_order" ||
    statusData.state === "paid" ||
    (statusData.state === "active" && statusData.order?.status === "open");

  /* ---------- Derived menu data ---------- */
  const entries = useMemo(() => Array.from(cart.values()), [cart]);
  const totalCount = useMemo(() => entries.reduce((sum, e) => sum + e.quantity, 0), [entries]);
  const subtotalPaise = useMemo(
    () => entries.reduce((sum, e) => sum + e.item.price_paise * e.quantity, 0),
    [entries],
  );
  const dishes = useMemo(() => toDishes(items, categories), [items, categories]);
  const dishById = useMemo(() => new Map(dishes.map((d) => [d.item.id, d])), [dishes]);
  const picks = useMemo(
    () => getPicks(dishes, CHEF_SPECIAL_ITEM_IDS, tableNumber).slice(0, 8),
    [dishes, tableNumber],
  );
  const picksLabel = CHEF_SPECIAL_ITEM_IDS.length > 0 ? "Chef's Specials" : `${mascot.name}'s Picks`;
  const pickIds = useMemo(() => new Set(picks.map((d) => d.item.id)), [picks]);
  const favourites = useMemo(() => dishes.filter((d) => favouriteIds.has(d.item.id)), [dishes, favouriteIds]);
  const pairings = useMemo(() => getPairings(dishes, new Set(cart.keys())), [dishes, cart]);

  const groups: DiscoveryGroup[] = useMemo(
    () =>
      [
        { id: "picks", title: picksLabel, dishes: picks },
        ...categories.map((c) => ({
          id: c.id,
          title: c.name,
          dishes: dishes
            .filter((d) => d.item.category_id === c.id)
            .sort((a, b) => Number(b.item.available) - Number(a.item.available)),
        })),
      ].filter((g) => g.dishes.length > 0),
    [categories, dishes, picks, picksLabel],
  );

  const options: FilterOption[] = [
    { id: "all", label: "All", count: dishes.length },
    ...groups.map((g) => ({ id: g.id, label: g.title, count: g.dishes.length })),
    { id: "favourites", label: "Favourites", count: favourites.length },
  ];

  const sections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matches = (d: Dish) =>
      !q || d.item.name.toLowerCase().includes(q) || d.item.description.toLowerCase().includes(q);
    if (filter === "favourites") {
      return [{ id: filter, title: "Your favourites", dishes: favourites.filter(matches) }].filter((s) => s.dishes.length);
    }
    return groups
      .filter((g) => (filter === "all" ? g.id !== "picks" : g.id === filter))
      .map((g) => ({ ...g, dishes: g.dishes.filter(matches) }))
      .filter((g) => g.dishes.length > 0);
  }, [favourites, filter, groups, searchQuery]);

  const scope =
    filter === "all" || !options.some((o) => o.id === filter && o.count > 0)
      ? null
      : {
          label: options.find((o) => o.id === filter)?.label ?? "",
          dishes: filter === "favourites" ? favourites : (groups.find((g) => g.id === filter)?.dishes ?? []),
        };

  /* ---------- Effects ---------- */
  useIsoLayoutEffect(() => {
    // page.tsx hides the welcome before first paint when it was already seen.
    if (readStore("session", welcomeSeenKey(tableNumber))) {
      setWelcomeAlreadySeen(true);
      setWelcome(false);
    }
    document.getElementById("cust-welcome-seen")?.remove();
    setMinimised(readStore("session", COMPANION_MINIMISED_KEY) === "1");
  }, [tableNumber]);

  useEffect(() => {
    // The visit is over: the next guests at this table get a fresh hello.
    if (statusData.state === "paid") writeStore("session", welcomeSeenKey(tableNumber), null);
  }, [statusData.state, tableNumber]);

  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      // Two thresholds, so the height change can't make the header flicker.
      frame = requestAnimationFrame(() => setCompact((c) => (c ? window.scrollY > 16 : window.scrollY > 72)));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const hasOrderView = statusData.state !== "no_order";
  const showTracker = hasOrderView && viewMode === "tracker";
  const showDiscovery = !showTracker && !searchOpen && dishes.length > 0;

  useEffect(() => {
    const el = heroRef.current;
    if (!showDiscovery || !el) {
      // The hero is what shows first whenever the menu comes back.
      setHeroVisible(true);
      return;
    }
    const io = new IntersectionObserver(([entry]) => setHeroVisible(entry.intersectionRatio > 0.2), {
      threshold: [0, 0.2, 0.4],
    });
    io.observe(el);
    return () => io.disconnect();
  }, [showDiscovery]);

  // Speak up only when a ticket's real status changed since the last poll.
  const knownStatuses = useRef<Map<string, KotStatus> | null>(null);
  const orderStatus = statusData.order?.status;
  const knownOrderStatus = useRef(orderStatus);
  useEffect(() => {
    const kots = statusData.order?.kots ?? [];
    const before = knownStatuses.current;
    knownStatuses.current = new Map(kots.map((k) => [k.id, k.status]));
    const orderChanged = knownOrderStatus.current !== orderStatus;
    knownOrderStatus.current = orderStatus;
    if (!before) return;
    if (orderChanged && (orderStatus === "billed" || orderStatus === "paid")) {
      react(orderStatus, orderStatus, true);
      return;
    }
    const changed = kots.find((k) => before.has(k.id) && before.get(k.id) !== k.status);
    if (changed && changed.status !== "cancelled" && changed.status !== "held" && changed.status !== "new") {
      react(changed.status, changed.status, true);
    }
  }, [statusData, orderStatus, react]);

  /* ---------- Cart actions ---------- */
  const addToCart = useCallback(
    (dish: Dish, quantity = 1, origin?: DOMRect) => {
      const { item } = dish;
      if (!canAddItems || !item.available) return;
      setSubmitError(null);
      pendingRequestIdRef.current = null;
      setCart((prev) => {
        const next = new Map(prev);
        const existing = next.get(item.id);
        next.set(item.id, {
          item,
          quantity: Math.min(MAX_ITEM_QTY, (existing?.quantity ?? 0) + quantity),
          note: existing?.note ?? "",
        });
        return next;
      });

      if (origin && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const flight = { id: ++flightSeq.current, x: origin.left + origin.width / 2 - 10, y: origin.top };
        setFlights((f) => [...f.slice(-3), flight]);
      }

      const kinds = [...cartRef.current.keys(), item.id].map((id) => dishById.get(id)?.kind);
      const wantsDrink =
        dish.kind === "main" &&
        !drinkSuggested.current &&
        !kinds.includes("drink") &&
        dishes.some((d) => d.kind === "drink" && d.item.available);
      if (cartRef.current.size === 0) react("first_add", "added_to_cart", true);
      else if (wantsDrink) {
        drinkSuggested.current = true;
        react("suggest_drink", "recommending", true);
      } else react("more_adds", "added_to_cart");
    },
    [canAddItems, dishById, dishes, react],
  );
  const addFromCard = useCallback((dish: Dish, origin?: DOMRect) => addToCart(dish, 1, origin), [addToCart]);

  const updateQty = useCallback((menuItemId: string, delta: number) => {
    setSubmitError(null);
    pendingRequestIdRef.current = null;
    setCart((prev) => {
      const existing = prev.get(menuItemId);
      if (!existing) return prev;
      const next = new Map(prev);
      const newQty = existing.quantity + delta;
      if (newQty <= 0) next.delete(menuItemId);
      else next.set(menuItemId, { ...existing, quantity: Math.min(MAX_ITEM_QTY, newQty) });
      return next;
    });
  }, []);

  const updateNote = (menuItemId: string, note: string) => {
    pendingRequestIdRef.current = null;
    setCart((prev) => {
      const existing = prev.get(menuItemId);
      if (!existing) return prev;
      return new Map(prev).set(menuItemId, { ...existing, note });
    });
  };

  const removeFromCart = (menuItemId: string) => {
    setSubmitError(null);
    pendingRequestIdRef.current = null;
    setCart((prev) => {
      const next = new Map(prev);
      next.delete(menuItemId);
      return next;
    });
  };

  const handlePlaceOrder = async () => {
    if (submittingRef.current || entries.length === 0) return;
    submittingRef.current = true;
    setSubmitting(true);
    setSubmitError(null);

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

      if (res.status === 404) {
        // Refused: the table was paid. The status decides between receipt and expired.
        pendingRequestIdRef.current = null;
        setSubmitError(QR_EXPIRED_MESSAGE);
        await fetchStatus();
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        pendingRequestIdRef.current = null;
        setSubmitError(data.error || "Could not place your order.");
        // Something may have just sold out, or the table may have moved on.
        void refreshMenu();
        return;
      }

      pendingRequestIdRef.current = null;
      setPlaced({
        kotNo: data.kot_no,
        held: data.kot_status === "held",
        lines: entries.map((e) => ({ name: e.item.name, quantity: e.quantity })),
      });
      setCart(new Map());
      setCartOpen(false);
      setAwaitingOrder(true);
      drinkSuggested.current = false;
      await fetchStatus();
      setViewMode("tracker");
      window.scrollTo({ top: 0 });
    } catch {
      setSubmitError("Network error. Tap Place order again to safely retry.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  /* ---------- UI actions ---------- */
  const openDish = useCallback(
    (dish: Dish) => {
      setAssistant((a) => ({ ...a, open: false }));
      setDetail({ dish, open: true });
    },
    [],
  );
  const openAssistant = (view: AssistantView) => setAssistant({ open: true, view });
  const dismissWelcome = () => {
    writeStore("session", welcomeSeenKey(tableNumber), "1");
    setWelcome(false);
  };
  const scrollToMenu = () =>
    requestAnimationFrame(() => menuRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  const selectFilter = (id: string) => {
    setFilter(id);
    scrollToMenu();
  };
  const changeView = (view: "menu" | "tracker") => {
    if (view === viewMode) return;
    setViewMode(view);
    window.scrollTo({ top: 0 });
    if (view === "menu") react("welcome_back", "welcome");
  };
  const closeSearch = () => {
    setSearchOpen(false);
    setSearchQuery("");
  };
  const toggleSearch = () => {
    if (searchOpen) {
      closeSearch();
      return;
    }
    setViewMode("menu");
    setFilter("all");
    setSearchOpen(true);
    window.scrollTo({ top: 0 });
  };
  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);
  const minimise = (value: boolean) => {
    setMinimised(value);
    writeStore("session", COMPANION_MINIMISED_KEY, value ? "1" : null);
  };

  const overlayOpen = welcome || cartOpen || detail.open || assistant.open || placed !== null;
  const inMenu = !showTracker;
  const companionVisible = inMenu && !heroVisible && !minimised && !searchOpen && !overlayOpen && dishes.length > 0;

  const notice =
    statusData.state === "pending"
      ? "Your first order is waiting for staff. Once they confirm it, you can add more."
      : statusData.state === "active" && statusData.order?.status === "billed"
        ? "This table has been billed. Please ask staff if you want to add more."
        : statusData.state === "rejected"
          ? "Staff couldn't confirm this device. Please ask them for help."
          : null;

  const themeStyle = {
    "--m-soft": mascot.theme.soft,
    "--m-mid": mascot.theme.mid,
    "--m-accent": mascot.theme.accent,
    "--m-deep": mascot.theme.deep,
  } as React.CSSProperties;

  if (expired) return <QrExpired tableNumber={tableNumber} />;

  if (statusData.receiptOnly) {
    return (
      <MotionConfig reducedMotion="user">
        <main style={themeStyle} className="min-h-dvh">
          <OrderTracker
            statusData={statusData}
            mascot={mascot}
            tableNumber={tableNumber}
            gstHalfPercent={gstHalfPercent}
            offline={failures >= 2}
            onRetry={fetchStatus}
          />
        </main>
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div style={themeStyle} className="min-h-dvh pb-[calc(7.5rem+var(--safe-b))]">
        <CustomerHeader
          mascot={mascot}
          tableNumber={tableNumber}
          compact={compact}
          showAvatar={inMenu && !welcome && (searchOpen || (minimised && !heroVisible))}
          cartCount={totalCount}
          searchOpen={searchOpen}
          onBuddy={() => {
            minimise(false);
            openAssistant("home");
          }}
          onSearch={toggleSearch}
          onCart={() => setCartOpen(true)}
          view={showTracker ? "tracker" : "menu"}
          onView={changeView}
          hasOrder={hasOrderView}
        />

        <main className="mx-auto max-w-6xl">
          {showTracker ? (
            <OrderTracker
              statusData={statusData}
              mascot={mascot}
              tableNumber={tableNumber}
              gstHalfPercent={gstHalfPercent}
              offline={failures >= 2}
              onRetry={fetchStatus}
              onAddMore={() => changeView("menu")}
              onStartNewOrder={() => changeView("menu")}
            />
          ) : dishes.length === 0 ? (
            <CustomerEmptyState
              tableNumber={tableNumber}
              state="thinking"
              line={firstLine(mascot.number, "error")}
              title="The menu isn't ready yet"
              description="There are no dishes to show right now. Try again in a moment, or ask our staff."
              action={
                <button type="button" onClick={refreshMenu} className="tb-btn tb-btn-dark">
                  Check again
                </button>
              }
            />
          ) : (
            <>
              {showDiscovery && (
                <>
                  <MenuHero
                    ref={heroRef}
                    mascot={mascot}
                    tableNumber={tableNumber}
                    showMascot={!welcome}
                    state={reaction?.state ?? "idle"}
                    line={reaction?.text ?? firstLine(mascot.number, "hero")}
                    burst={burst}
                    onMascotTap={() => {
                      setBurst((b) => b + 1);
                      react("tapped", "excited", true);
                    }}
                    onHelp={() => openAssistant("home")}
                    onSurprise={() => openAssistant("surprise")}
                  />
                  <FoodDiscoveryAccordion groups={groups} onOpenDish={openDish} onViewAll={selectFilter} />
                </>
              )}

              <section ref={menuRef} aria-label="Menu" className={`scroll-mt-14 ${showDiscovery ? "pt-10 md:pt-16" : "pt-2"}`}>
                {notice && (
                  <p role="status" className="mx-4 mb-3 flex gap-2.5 rounded-[22px] bg-[var(--yellow-soft)] px-5 py-4 text-sm font-semibold leading-snug md:mx-8">
                    <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {notice}
                  </p>
                )}
                {searchOpen && (
                  <div className="relative px-4 pb-1 md:px-8">
                    <Search className="pointer-events-none absolute left-9 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--muted)] md:left-[52px]" aria-hidden />
                    <input
                      ref={searchRef}
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyDown={(e) => e.key === "Escape" && closeSearch()}
                      aria-label="Search dishes"
                      placeholder="Search dishes"
                      className="h-14 w-full rounded-full bg-white pl-[52px] pr-5 text-base font-semibold shadow-[inset_0_0_0_2px_var(--ink)] placeholder:text-[#6B6C72]"
                    />
                  </div>
                )}
                {showDiscovery && <h2 className="tb-display px-4 pb-2 text-[1.75rem] md:px-8 md:text-5xl">The full menu</h2>}

                <div className={`sticky z-20 bg-[var(--paper)]/95 backdrop-blur-sm ${hasOrderView ? "top-[122px] md:top-14" : "top-14"}`}>
                  <CategoryNavigation options={options} active={filter} onSelect={selectFilter} />
                </div>

                {sections.length === 0 ? (
                  filter === "favourites" && !searchQuery ? (
                    <CustomerEmptyState
                      tableNumber={tableNumber}
                      line={firstLine(mascot.number, "empty_favourites")}
                      title="No favourites yet"
                      description="Tap the heart on any dish and it will be saved on this phone."
                      action={
                        <button type="button" onClick={() => selectFilter("all")} className="tb-btn tb-btn-dark">
                          Browse all dishes
                        </button>
                      }
                    />
                  ) : (
                    <CustomerEmptyState
                      tableNumber={tableNumber}
                      state="thinking"
                      line={firstLine(mascot.number, "no_results")}
                      title={searchQuery ? "No dishes match that" : "Nothing here right now"}
                      description="Check the spelling, or let me suggest something instead."
                      action={
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setSearchQuery("");
                              setFilter("all");
                            }}
                            className="tb-btn tb-btn-dark"
                          >
                            Show everything
                          </button>
                          <button type="button" onClick={() => openAssistant("home")} className="tb-btn tb-btn-light">
                            Help me choose
                          </button>
                        </>
                      }
                    />
                  )
                ) : (
                  <div className="space-y-9 px-4 pt-3 md:space-y-14 md:px-8">
                    {sections.map((section) => (
                      <section key={section.id} aria-label={section.title}>
                        <h3 className="text-xl font-extrabold tracking-tight md:text-3xl">{section.title}</h3>
                        <div className="mt-3 grid gap-3 md:mt-5 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
                          {section.dishes.map((dish) => (
                            <MenuItemCard
                              key={dish.item.id}
                              dish={dish}
                              quantity={cart.get(dish.item.id)?.quantity ?? 0}
                              disabled={!canAddItems}
                              favourite={favouriteIds.has(dish.item.id)}
                              badge={
                                CHEF_SPECIAL_ITEM_IDS.length > 0 && pickIds.has(dish.item.id) ? "Chef's special" : undefined
                              }
                              onAdd={addFromCard}
                              onUpdateQty={updateQty}
                              onToggleFavourite={toggleFavouriteId}
                              onOpen={openDish}
                            />
                          ))}
                        </div>
                      </section>
                    ))}
                    <p className="pb-4 text-center text-xs text-[var(--muted)]">
                      Prices exclude {gstTotalPercent} GST, added on the final bill.
                    </p>
                  </div>
                )}
              </section>
            </>
          )}
        </main>

        <FloatingMascot
          mascot={mascot}
          tableNumber={tableNumber}
          visible={companionVisible}
          raised={totalCount > 0 && canAddItems}
          reaction={reaction}
          onRecommend={() => openAssistant("home")}
          onSurprise={() => openAssistant("surprise")}
          onFavourites={() => selectFilter("favourites")}
          onTrack={hasOrderView ? () => changeView("tracker") : undefined}
          onMinimise={() => minimise(true)}
        />

        <FloatingCartBar
          visible={totalCount > 0 && canAddItems && !overlayOpen}
          count={totalCount}
          subtotalPaise={subtotalPaise}
          onOpen={() => setCartOpen(true)}
          flights={flights}
          onLanded={(id) => setFlights((f) => f.filter((x) => x.id !== id))}
        />

        <FoodDetailSheet
          dish={detail.dish ? (dishById.get(detail.dish.item.id) ?? detail.dish) : null}
          open={detail.open}
          mascot={mascot}
          tableNumber={tableNumber}
          line={firstLine(mascot.number, "detail")}
          inCart={detail.dish ? (cart.get(detail.dish.item.id)?.quantity ?? 0) : 0}
          disabled={!canAddItems}
          favourite={detail.dish ? favouriteIds.has(detail.dish.item.id) : false}
          related={
            detail.dish
              ? dishes
                  .filter(
                    (d) =>
                      d.item.category_id === detail.dish?.item.category_id &&
                      d.item.id !== detail.dish.item.id &&
                      d.item.available,
                  )
                  .slice(0, 3)
              : []
          }
          gstTotalPercent={gstTotalPercent}
          onClose={() => setDetail((d) => ({ ...d, open: false }))}
          onAdd={(dish, quantity) => {
            addToCart(dish, quantity);
            setDetail((d) => ({ ...d, open: false }));
          }}
          onToggleFavourite={toggleFavouriteId}
          onOpen={openDish}
        />

        <RecommendationSheet
          open={assistant.open}
          initialView={assistant.view}
          mascot={mascot}
          tableNumber={tableNumber}
          dishes={dishes}
          scope={scope}
          cartQty={(id) => cart.get(id)?.quantity ?? 0}
          canAdd={canAddItems}
          onAdd={(dish) => addToCart(dish)}
          onAddMany={(list) => {
            list.forEach((dish) => addToCart(dish));
            setAssistant((a) => ({ ...a, open: false }));
            setCartOpen(true);
          }}
          onOpenDish={openDish}
          onClose={() => setAssistant((a) => ({ ...a, open: false }))}
        />

        <CartDrawer
          open={cartOpen}
          mascot={mascot}
          tableNumber={tableNumber}
          entries={entries}
          dishById={dishById}
          pairings={pairings}
          submitting={submitting}
          canSubmit={canAddItems}
          error={submitError}
          gstTotalPercent={gstTotalPercent}
          onClose={() => setCartOpen(false)}
          onUpdateQty={updateQty}
          onUpdateNote={updateNote}
          onRemove={removeFromCart}
          onAddPairing={(dish) => addToCart(dish)}
          onHelp={() => {
            setCartOpen(false);
            openAssistant("home");
          }}
          onSubmit={handlePlaceOrder}
        />

        <OrderSuccess
          placed={placed}
          mascot={mascot}
          tableNumber={tableNumber}
          canBrowse={canAddItems && hasOrderView}
          onTrack={() => setPlaced(null)}
          onBrowse={() => {
            setPlaced(null);
            changeView("menu");
          }}
        />

        {!welcomeAlreadySeen && (
          <AnimatePresence>
            {welcome && (
              <WelcomeExperience
                key="welcome"
                mascot={mascot}
                tableNumber={tableNumber}
                onExplore={dismissWelcome}
                onPicks={() => {
                  dismissWelcome();
                  openAssistant("results");
                }}
              />
            )}
          </AnimatePresence>
        )}
      </div>
    </MotionConfig>
  );
}
