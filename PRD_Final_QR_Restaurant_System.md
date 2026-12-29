# PRD: QR Restaurant Ordering and Management System (Final)

Parth Lalwani · Bundals Hackathon, Restaurant domain · 29 December 2026

This is the single source of truth. It replaces the earlier functional PRD and UI/UX PRD.

## 1. Problem and goal

Restaurants that handle menus, orders, kitchen messages and billing by hand face delays, wrong items and no clear view of stock or sales.

**Goal:** a customer scans a table QR, orders and tracks the order. The kitchen receives it live, the admin bills it, and stock updates. The full loop must be demoable in under 3 minutes.

## 2. Users

| User | Access | Can do |
| --- | --- | --- |
| Customer | No login, table QR | Browse, search, order, track status, view own bill |
| Kitchen | Login | See KOTs, update preparation status |
| Admin | Login | Everything in Admin; can also open Kitchen |

## 3. Scope

Build in priority order. Do not start a lower priority until the one above works end to end.

| Priority | Features |
| --- | --- |
| Must | Table QR, menu, cart, order placement, staff confirmation |
| Must | Live kitchen screen, customer status tracking |
| Must | Admin tables, orders, GST bill, manual cash/UPI payment |
| Must | Stock deduction and low-stock alert (needed for the demo) |
| Should | Menu add/edit/delete/sold out, ingredient and recipe editing |
| Should | Dashboard, menu search and category filter, mascots and animations |
| Could | Analytics, AI stock run-out and reorder advice |
| Later | Staff management screen, demand forecasting, expiry tracking, online payments |

Until the staff screen exists, seed one admin and one kitchen account.

## 4. Core flow and business rules

### 4.1 Terms
- **Order (bill):** one table visit. A table has at most one unclosed order.
- **KOT:** one submission of items within an order. Each "add more items" creates a new KOT, numbered 1, 2, 3.

### 4.2 Flow
1. Customer scans the QR at `/t/[qrToken]`; the app identifies the table.
2. Customer adds items and notes, then places the order.
3. If this device is not yet confirmed for the order, the KOT is **held** and the customer sees "Waiting for staff confirmation".
4. Admin confirms or rejects. Confirmed KOTs appear in the kitchen.
5. Kitchen moves each KOT: Accept → Preparing → Ready.
6. Admin marks each KOT served.
7. Admin generates the GST bill, then marks it paid (cash or UPI).
8. The order closes and the table becomes Available.

### 4.3 Statuses

| Object | Statuses |
| --- | --- |
| KOT | held, new, accepted, preparing, ready, served, cancelled |
| Order | pending, open, billed, paid, cancelled |
| Table (derived from its order) | Available (no order, or pending), Occupied (open or billed) |

Statuses move forward only. The server rejects invalid transitions.

### 4.4 Rules
- **QR misuse:** the printed QR can be photographed and reused. Every new device needs staff confirmation before its first KOT reaches the kitchen, including a second phone joining an occupied table.
- On first submission the server sets a secure, httpOnly device cookie.
- A confirmed device sees the whole table order. It keeps read access until 30 minutes after payment, so it can see the paid state.
- A KOT can be cancelled by staff only while held or new.
- A bill can be generated only when every KOT is served or cancelled, with at least one served.
- After billing, no new items can be added. The customer is told to ask staff.
- Sold-out items are rejected by the server at submission.
- A double tap or retry must not create a duplicate KOT.
- Quantity per item: 1 to 20. Note: up to 200 characters.

### 4.5 Money
- Prices exclude GST. GST is 5% (2.5% CGST + 2.5% SGST), configurable.
- Store money as integer paise. All totals are calculated on the server.
- Each order item stores the name and price at the time of ordering.
- The invoice has a sequential number, date, table, items, subtotal, CGST, SGST, total and payment method, with a print view. Restaurant details and GSTIN are clearly marked demo placeholders.
- UPI and cash are marked manually. No payment gateway.

### 4.6 Stock
- Stock is deducted once, when the kitchen accepts a KOT, using the recipe mapping, in one database transaction.
- Every deduction is recorded in stock movements.
- Low stock: quantity ≤ low limit. Low stock warns the admin and does not block orders.

## 5. Screens

### 5.1 Customer: `/t/[qrToken]` (mobile first)
- Branding, welcome, table number, mascot
- Menu categories, search and filter
- Item cards: image (with placeholder), name, description, price, sold-out state
- Cart bottom sheet with quantity controls and per-item notes
- Order confirmation
- Status tracker for each KOT, "add more items", current bill and payment state

### 5.2 Kitchen: `/kitchen`
- Login
- Live cards for new, accepted, preparing and ready KOTs
- Order ID, KOT number, table, items, quantities, notes (prominent), order time, elapsed time
- Accept, Preparing, Ready buttons

### 5.3 Admin: `/admin` (sidebar and top bar)

| Screen | Functions |
| --- | --- |
| Dashboard | Today's paid revenue, today's order count, popular dishes by quantity, recent orders, table occupancy, quick links |
| Tables | Create tables, status badge, current order, pending confirmations, confirm/reject, generate and download QR |
| Orders | List and details, status filter, cancel, mark served |
| Billing | Generate bill, print invoice, mark paid |
| Menu | Categories and items: add, edit, delete, price, sold out. Delete only hides the item so old bills stay correct |
| Inventory | Ingredients, quantities, low limits, recipe mapping, alerts |
| Analytics | Sales report, peak hours (KOTs per hour), AI insights |
| Staff (Later) | Create and manage admin and kitchen access |

"Today" and all displayed times use India time (Asia/Kolkata).

## 6. AI insights (Could)

| Insight | Calculation |
| --- | --- |
| Days of stock left | Current quantity ÷ average daily use (last 7 days) |
| Reorder quantity | max(0, average daily use × cover days − current quantity); cover days defaults to 7 |

- With no usage, show "Not enough data" (never divide by zero).
- The app calculates all numbers. Gemini, called only from the server, rewrites them as plain advice.
- If Gemini fails or is slow, show the calculated result.
- Seeded history is labelled "Sample data" on screen.

## 7. Design

Two visual systems over one shared backend. No fixed colour codes: choose the palette during implementation and keep contrast readable. Use Lucide icons, not emoji. Avoid heavy gradients and glassmorphism.

| Area | Style |
| --- | --- |
| Admin | Clean SaaS: light neutrals, sidebar, simple cards and tables, subtle borders, status badges |
| Kitchen | High readability, large buttons, colour plus text labels for status, no distractions |
| Customer | Warm and playful, matched to the mascots |

Animation uses Framer Motion on customer screens: page, card and drawer transitions, button feedback, status changes. Admin and Kitchen use only short functional transitions. Animation must never slow ordering. Respect `prefers-reduced-motion`.

### 7.1 Mascots (customer screens only)
- Files: `public/mascots/mascot-01.png` to `mascot-05.png`, added separately. Do not invent other assets or expressions.
- One central config. Mascot number = ((table number − 1) mod 5) + 1, so it never changes on refresh.
- Reusable component with a size prop and a graceful placeholder if the image is missing.
- Animate the single image:

| State | Animation |
| --- | --- |
| No order yet | Gentle float |
| Just scanned | Welcome wave |
| Browsing | Curious movement |
| Order placed | Excited bounce |
| Preparing | Subtle rhythm |
| Ready | Happy celebration |
| Paid | Payment celebration |

### 7.2 Shared components
Mascot, MenuItemCard, CartDrawer, OrderTracker, KOTCard, TableCard, StatusBadge, DashboardStatCard, Sidebar, Navbar, Modal, ConfirmationDialog, EmptyState, LoadingState.

## 8. Tech stack

| Layer | Choice |
| --- | --- |
| App | Next.js (App Router), TypeScript, Route Handlers and Server Actions |
| Styling and motion | Tailwind CSS, Framer Motion, Lucide React |
| Database, auth, realtime | Supabase (PostgreSQL) |
| AI | Gemini API |
| Hosting | Vercel |

## 9. Data model

| Table | Key fields |
| --- | --- |
| staff_profiles | user_id, name, role (admin, kitchen) |
| dining_tables | number (unique), qr_token (random, unique) |
| categories | name, sort_order |
| menu_items | category_id, name, description, image_url, price_paise, available, archived |
| orders | table_id, status, invoice_no, subtotal_paise, cgst_paise, sgst_paise, total_paise, payment_method, created_at, billed_at, paid_at |
| order_devices | order_id, token_hash, status (pending, confirmed, rejected) |
| kots | order_id, device_id, kot_no, status, request_id (unique), created_at, accepted_at |
| order_items | kot_id, menu_item_id, name, price_paise, quantity, note |
| ingredients | name, quantity, unit, low_limit |
| recipe_items | menu_item_id, ingredient_id, quantity_used |
| stock_movements | ingredient_id, kot_id, change, created_at, is_sample |

Add a database constraint so a table has only one order in pending, open or billed state.

## 10. Security and reliability
- Enable Row Level Security on all tables. Anonymous users get no direct table access.
- All customer reads and writes go through server routes that check the QR token and device cookie.
- Staff access is role based, enforced on the server and in the database, not only by hiding UI.
- The service role key and Gemini key stay server-side and out of the repository.
- Kitchen and admin use Supabase Realtime, with refresh every few seconds as fallback.
- The customer screen checks status every 3 to 5 seconds.
- All forms are validated. Every data screen has loading, empty, success and error states.
- No fake buttons or static mockups presented as working features.

## 11. Seed data
8 tables, 12 to 15 dishes with categories and INR prices, their ingredients and recipes, one admin, one kitchen user, and 7 days of labelled sample usage. Set one ingredient just above its low limit so the demo order triggers the alert.

## 12. Build order
1. Inspect the repository (create the project if empty), schema, RLS, seed data, design tokens.
2. Customer menu, cart, order placement.
3. Table confirmation, kitchen screen, status tracking, stock deduction.
4. Admin tables, orders, billing, low-stock alert. **The full loop must work here.**
5. Menu and inventory management.
6. Dashboard, mascots and animations.
7. Analytics and AI insights.
8. Deploy, test on a real phone, rehearse.
9. Staff screen, only if time remains.

## 13. Success criteria
- An order or confirmation request appears for staff within 5 seconds without manual refresh.
- Status changes show on the customer's phone.
- The bill equals the served items plus GST.
- Stock reduces exactly once per accepted KOT.
- An unconfirmed device cannot send items to the kitchen or read the table's order.

## 14. Demo script
1. Scan the Table 05 QR on a phone.
2. Order two dishes with a note.
3. Admin confirms the table.
4. Kitchen: Accept, Preparing, Ready. Show the phone updating.
5. Admin marks served and generates the bill.
6. Mark paid; show the celebration on the phone.
7. Show the low-stock alert.
