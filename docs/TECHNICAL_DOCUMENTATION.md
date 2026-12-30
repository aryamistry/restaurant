# Technical documentation

This document is for developers who maintain or extend the QR Restaurant system. For setup, see the [README](../README.md). The original requirements are in the [PRD](../PRD_Final_QR_Restaurant_System.md); where the two differ, this document describes the code.

## Contents

1. [Architecture](#1-architecture)
2. [Code layout](#2-code-layout)
3. [Order lifecycle](#3-order-lifecycle)
4. [Database](#4-database)
5. [Database functions](#5-database-functions)
6. [Authentication and security](#6-authentication-and-security)
7. [API reference](#7-api-reference)
8. [Live updates](#8-live-updates)
9. [Billing and stock](#9-billing-and-stock)
10. [Analytics and AI advice](#10-analytics-and-ai-advice)
11. [Customer interface](#11-customer-interface)
12. [Known limitations](#12-known-limitations)
13. [Making common changes](#13-making-common-changes)

## 1. Architecture

One Next.js app serves the pages and the API. Supabase provides the database, staff login and live updates.

```mermaid
flowchart LR
    C["Customer phone"] -->|"QR token + device cookie"| API["Next.js pages and API routes"]
    S["Staff browser"] -->|"Supabase session cookie"| API
    API -->|"Customer requests: service role"| DB[("Supabase PostgreSQL")]
    API -->|"Staff requests: user session + RLS"| DB
    DB -.->|"Realtime events"| S
    API -.->|"Optional"| G["Gemini API"]
```

Main design decisions:

- **Rules live in the database.** Order, payment and stock changes run in PostgreSQL functions, so each one is a single transaction with row locks.
- **Customers never access the database directly.** Their requests go through API routes that check the QR token and device cookie.
- **Staff access is checked twice**, in the API route and again in the database.

### Supabase clients

| File | Key | Used for |
| --- | --- | --- |
| `src/lib/supabase/client.ts` | Anon | Browser: staff login and Realtime |
| `src/lib/supabase/server.ts` | Anon + staff session | Staff pages and API routes. RLS applies |
| `src/lib/supabase/admin.ts` | Service role | Customer routes and staff account management. **Bypasses RLS; server only** |

## 2. Code layout

| Path | Contents |
| --- | --- |
| `src/app/t/[qrToken]/` | Customer page, styles, and error screens |
| `src/app/kitchen/` | Kitchen page |
| `src/app/admin/` | Admin pages and the printable invoice |
| `src/app/api/` | API routes ([section 7](#7-api-reference)) |
| `src/components/` | UI grouped by area |
| `src/middleware.ts` | Refreshes staff sessions. It does **not** enforce access |
| `src/lib/auth.ts` | `requireRole` (API) and `requirePageRole` (pages) |
| `src/lib/roles.ts` | Pages each role can open, and safe login redirects |
| `src/lib/customer-data.ts` | What a customer device may see |
| `src/lib/device-cookie.ts` | Creates, hashes and reads the device token |
| `src/lib/validation.ts`, `staff.ts`, `units.ts` | Input rules |
| `src/lib/analytics.ts` | Stock calculations |
| `src/lib/constants.ts` | Restaurant details, limits and GST rate |
| `src/lib/customer/` | Recommendations, mascot dialogue, motion and settings |

## 3. Order lifecycle

- **Order:** one table visit, with one bill. A table can have only one active order (`pending`, `open` or `billed`), enforced by a unique index.
- **KOT:** one submission within an order, numbered 1, 2, 3.
- **Device:** a customer's browser, identified by a cookie. Staff confirm it separately for each order.

### Order status

```mermaid
stateDiagram-v2
    [*] --> pending: first submission
    pending --> open: device confirmed
    pending --> cancelled: every KOT cancelled
    open --> cancelled: every KOT cancelled
    open --> billed: bill generated
    billed --> paid: payment recorded
```

### KOT status

```mermaid
stateDiagram-v2
    [*] --> held: unconfirmed device
    [*] --> new: confirmed device
    held --> new: device confirmed
    held --> cancelled
    new --> cancelled
    new --> accepted: stock deducted
    accepted --> preparing
    preparing --> ready
    ready --> served
```

A table shows as **Occupied** when its order is `open` or `billed`, and **Available** otherwise, including while the order is `pending`.

### Rules

- An unconfirmed device can submit once, then must wait for staff.
- A rejected device cannot order again on that order.
- KOTs can be cancelled only while `held` or `new`.
- A bill needs every KOT to be `served` or `cancelled`, with at least one `served`.
- No items can be added after billing.
- Each submission has a unique `request_id`, so a double tap or retry returns the existing KOT.
- Name and price are copied into `order_items`, so later menu edits do not change old bills.

### QR rotation

Recording a payment gives the table a new `qr_token` and stores the old one in `orders.closed_qr_token`. For 30 minutes, devices confirmed on that order can still open the old link to see their receipt. Everyone else sees the expired message.

## 4. Database

```mermaid
erDiagram
    dining_tables ||--o{ orders : has
    orders ||--o{ order_devices : has
    orders ||--o{ kots : has
    order_devices ||--o{ kots : submits
    kots ||--o{ order_items : contains
    categories ||--o{ menu_items : groups
    menu_items ||--o{ order_items : "ordered as"
    menu_items ||--o{ recipe_items : uses
    ingredients ||--o{ recipe_items : "used in"
    ingredients ||--o{ stock_movements : logs
    kots |o--o{ stock_movements : causes
```

| Table | Purpose | Notable columns |
| --- | --- | --- |
| `staff_profiles` | Role for each Supabase Auth user | `role` (`admin`, `waiter`, `kitchen`), `active` |
| `dining_tables` | Tables | `number` (unique), `qr_token` (random, unique) |
| `categories` | Menu sections | `name` (unique), `sort_order` |
| `menu_items` | Dishes | `price_paise`, `available`, `archived` |
| `orders` | Table visits and bills | `status`, `invoice_no`, totals in paise, `payment_method`, `closed_qr_token` |
| `order_devices` | Devices on an order | `token_hash`, `status` (`pending`, `confirmed`, `rejected`) |
| `kots` | Kitchen tickets | `kot_no`, `status`, `request_id` (unique) |
| `order_items` | Items on a ticket | `name`, `price_paise`, `quantity` (1 to 20), `note` (up to 200 characters) |
| `ingredients` | Stock | `quantity`, `unit` (`Kg`, `g`, `L`, `ml`), `low_limit` |
| `recipe_items` | Ingredients per dish | `quantity_used`, in the ingredient's unit |
| `stock_movements` | Stock history | `change`, `kot_id` (null for manual changes), `is_sample` |

Money is stored as whole paise (₹1 = 100 paise). Stock amounts have three decimal places. Menu items are archived rather than deleted.

### Migrations

| File | Change |
| --- | --- |
| `001_initial_schema.sql` | Tables, RLS, functions and Realtime |
| `002_rotate_qr_after_payment.sql` | New QR token after payment |
| `003_ingredient_units.sql` | Four allowed units, with safe conversion |
| `004_waiter_role.sql` | Waiter role |
| `005_staff_management.sql` | Active flag and last-admin protection |

Files are applied by hand, in order. After re-running one, re-run every later file; otherwise older function versions, including their role checks, replace the newer ones.

### Database grants

The migrations rely on Supabase's default table privileges for the `authenticated` and `service_role` roles. If your project does not grant them automatically, requests fail with "permission denied for table". In that case, run this after the migrations:

```sql
grant select, insert, update, delete on all tables in schema public to service_role;
grant select on all tables in schema public to authenticated;
grant insert, update, delete on
  public.staff_profiles, public.dining_tables, public.categories,
  public.menu_items, public.recipe_items
  to authenticated;
grant insert, delete on public.ingredients to authenticated;
grant insert on public.stock_movements to authenticated;
```

RLS still decides which rows each person can use. Do not grant a full `update` on `ingredients`: migration 003 blocks direct unit changes so that recipes and history are always converted together.

## 5. Database functions

| Function | Allowed | What it does |
| --- | --- | --- |
| `place_customer_order` | Service role | Checks the table, device and items, then creates the KOT |
| `admin_confirm_device` | Admin, waiter | Confirms a device and releases its held KOTs |
| `admin_reject_device` | Admin, waiter | Rejects a device and cancels its held KOTs |
| `kitchen_advance_kot` | Admin, kitchen | Moves a KOT forward; deducts stock on acceptance |
| `admin_mark_kot_served` | Admin, waiter | Moves a KOT from `ready` to `served` |
| `admin_cancel_kot` | Admin, waiter | Cancels a `held` or `new` KOT |
| `admin_generate_bill` | Admin, waiter | Calculates totals and assigns the invoice number |
| `admin_mark_paid` | Admin, waiter | Records payment and rotates the QR token |
| `admin_update_ingredient` | Admin | Edits stock; converts units, recipes and history together |

The `admin_` prefix is historical: many of these also allow waiters. Functions report failures as codes such as `ORDER_ALREADY_BILLED`, which the API routes turn into readable messages.

Role helpers: `is_staff()`, `is_admin()`, `can_manage_floor()` (admin or waiter) and `can_use_kitchen()` (admin or kitchen). All of them ignore inactive staff.

## 6. Authentication and security

### Staff

Staff sign in with a Supabase Auth email and password. Their role comes from `staff_profiles`.

| Area | Admin | Waiter | Kitchen |
| --- | :---: | :---: | :---: |
| Tables, orders, billing | Yes | Yes | No |
| Create tables | Yes | No | No |
| Kitchen screen | Yes | No | Yes |
| Dashboard, menu, inventory, analytics, staff | Yes | No | No |

- Every admin page calls `requirePageRole` itself, because a layout does not run again when someone moves between pages inside it.
- Role and active status are read on each request, so deactivation applies from the next one.
- A database trigger stops admins from removing their own access and keeps at least one active admin.

### Customers

- On the first order, the server creates a random 32-byte token and stores it in the `qr_device_token` cookie: `httpOnly`, `SameSite=Lax`, `Secure` on HTTPS, valid for 30 days.
- The database stores only the token's SHA-256 hash.
- An unconfirmed device sees only its own held items. A confirmed device sees the whole table order.

### Database

RLS is enabled on every table and anonymous users have no table access. Staff can read orders and KOTs but can change them only through the functions above.

### Secrets

`SUPABASE_SERVICE_ROLE_KEY` and `GEMINI_API_KEY` must stay on the server. Never give them a `NEXT_PUBLIC_` prefix, and never import `src/lib/supabase/admin.ts` into a client component.

## 7. API reference

Requests and responses use JSON. Errors have the form `{ "error": "message" }`.

| Status | Meaning |
| --- | --- |
| 400 | Invalid input |
| 401 | Not signed in |
| 403 | Role not allowed, account inactive, or device rejected |
| 404 | Not found, or QR code expired |
| 409 | Conflicts with the current state, such as a sold-out item or duplicate name |
| 500 | Unexpected error |

### Customer

| Method and path | Purpose |
| --- | --- |
| `GET /api/t/[qrToken]/menu` | Table number, categories and items |
| `POST /api/t/[qrToken]/orders` | Place an order |
| `GET /api/t/[qrToken]/status` | Order state visible to this device |

Example order, with up to 50 items:

```json
{
  "requestId": "a-unique-id-of-8-to-128-characters",
  "items": [
    { "menuItemId": "menu-item-uuid", "quantity": 2, "note": "Less spicy" }
  ]
}
```

A new KOT returns `201`; a repeated `requestId` returns `200` with `"duplicate": true`. Prices are never accepted from the client.

The status response has a `state` of `no_order`, `pending`, `rejected`, `active` or `paid`.

### Kitchen (admin, kitchen)

| Method and path | Body |
| --- | --- |
| `GET /api/kitchen/kots` | |
| `POST /api/kitchen/kots/[kotId]/advance` | `{ "nextStatus": "accepted" }`, or `preparing`, or `ready` |

### Table service (admin, waiter)

| Method and path | Purpose or body |
| --- | --- |
| `GET /api/admin/tables` | Tables, active orders and pending devices |
| `POST /api/admin/tables` | **Admin only.** `{ "number": 9 }` |
| `GET /api/admin/tables/[tableId]/qr` | QR image and link |
| `GET /api/admin/pending-confirmations` | Devices waiting for approval |
| `POST /api/admin/devices/[deviceId]/confirm` | Confirm a device |
| `POST /api/admin/devices/[deviceId]/reject` | Reject a device |
| `GET /api/admin/orders?status=open` | Latest 100 orders; `status` is optional |
| `POST /api/admin/kots/[kotId]/served` | Mark served |
| `POST /api/admin/kots/[kotId]/cancel` | Cancel |
| `POST /api/admin/orders/[orderId]/bill` | Generate the bill |
| `POST /api/admin/orders/[orderId]/pay` | `{ "paymentMethod": "cash" }`, or `upi` |

### Management (admin)

| Method and path | Purpose or body |
| --- | --- |
| `GET /api/admin/dashboard` | Dashboard figures |
| `GET /api/admin/low-stock` | Ingredients at or below their limit |
| `GET`, `POST /api/admin/categories` | `name`, `sortOrder` |
| `PATCH`, `DELETE /api/admin/categories/[categoryId]` | Delete works only when no menu items, including archived ones, use the category |
| `GET`, `POST /api/admin/menu-items` | `categoryId`, `name`, `description`, `imageUrl`, `pricePaise`, `available` |
| `PATCH`, `DELETE /api/admin/menu-items/[itemId]` | Delete archives the item |
| `GET`, `POST /api/admin/ingredients` | `name`, `unit`, `quantity`, `lowLimit` |
| `PATCH /api/admin/ingredients/[ingredientId]` | Any of the fields above |
| `GET /api/admin/recipes` | Dishes, ingredients and recipes |
| `PUT /api/admin/recipes/[menuItemId]` | Replaces the recipe: `{ "items": [{ "ingredientId", "quantityUsed" }] }` |
| `GET /api/admin/analytics?coverDays=7` | Sales, peak hours and stock; 1 to 30 days |
| `POST /api/admin/analytics/insights` | `{ "coverDays": 7 }` |
| `GET`, `POST /api/admin/staff` | `name`, `email`, `password`, `role` |
| `PATCH`, `DELETE /api/admin/staff/[userId]` | Update `name`, `role` or `active`, or delete the account |
| `POST /api/admin/staff/[userId]/password` | `{ "password": "..." }`, at least 8 characters |

### Session

`POST /api/auth/logout` signs the staff member out. Login happens in the browser through Supabase Auth.

## 8. Live updates

Staff screens reload their data when Realtime reports a change, and also poll in case an event is missed.

| Screen | Realtime | Polling |
| --- | :---: | --- |
| Kitchen, tables, orders, billing, top-bar alerts | Yes | 5 seconds |
| Dashboard | No | 8 seconds |
| Customer, following an order | No | 4 seconds |
| Customer, only browsing | No | 15 seconds |

Realtime is enabled for `orders`, `kots`, `order_devices` and `ingredients`.

## 9. Billing and stock

### Billing

```text
subtotal = sum of price × quantity for served KOTs
CGST     = round(subtotal × rate / 2)
SGST     = round(subtotal × rate / 2)
total    = subtotal + CGST + SGST
```

`GST_RATE_BPS` sets the rate from 0 to 5000 basis points; invalid values fall back to 500 (5%). Invoice numbers come from a database sequence, for example `INV-0001`. Payments are recorded by hand; there is no payment gateway.

### Stock

When a KOT is accepted, one transaction:

1. adds up the ingredients needed from the recipes;
2. writes one `stock_movements` row per ingredient; and
3. reduces each ingredient by the same amount.

A unique index on KOT and ingredient prevents a second deduction. Stock is **low** when the quantity is at or below `low_limit`. Low stock raises an alert but does not block orders, so quantities can go below zero.

Units convert only within weight (`Kg`, `g`) or volume (`L`, `ml`). A conversion is refused if it would lose precision.

## 10. Analytics and AI advice

- **Sales:** paid orders from the last 30 days, by day and payment method.
- **Peak hours:** KOTs that were not cancelled, by hour, over the last 30 days.
- **Average daily use:** stock reductions in the last 7 days ÷ 7. Manual reductions count as use.
- **Days left:** current stock ÷ average daily use.
- **Reorder amount:** `max(0, average daily use × cover days − current stock)`.

Dates and hours use India time (`Asia/Kolkata`). Seeded usage is labelled as sample data.

The app calculates every number; Gemini only rewrites the results as advice. Ingredient names and stock figures are sent to Google, but no customer or staff data. With no API key, an error, or no reply within 4.5 seconds, the app shows its own calculated summary.

## 11. Customer interface

- `CustomerOrderClient.tsx` holds the cart, polling and view state. The cart is kept in memory, so a page refresh clears it.
- Favourites are saved in the browser's `localStorage`. The welcome screen and mascot preferences use `sessionStorage`.
- Suggestions come from rules in `src/lib/customer/recommend.ts`, based on dish and category names. No AI is involved.
- The mascot is `((table number − 1) mod 5) + 1`, set up in `src/lib/mascots.ts`.
- To feature chef's specials, add menu item IDs to `CHEF_SPECIAL_ITEM_IDS` in `src/lib/customer/config.ts`.

## 12. Known limitations

| Limitation | Effect |
| --- | --- |
| Invoice numbers are padded with `lpad(..., 4)`, which cuts longer numbers | From the 10,000th invoice, numbers repeat and **billing fails**. Fix before long-term use |
| Saving a recipe deletes and re-inserts it in two steps | If the second step fails, the recipe is lost |
| No rate limiting in the app | Customer endpoints can be flooded with requests |
| No automated tests, and ESLint is not configured | Changes need manual checking |
| QR codes change after every payment | Permanently printed codes will not work |
| Popular dishes reads up to 500 KOTs with no date filter or ordering | The figure is not "today", and is incomplete on large data |
| The Gemini model name is fixed in the code | If Google retires it, the app falls back to the calculated summary |
| Restaurant details are fixed in the code | Changing them needs a new deployment |
| The home page still says later build steps are unfinished | Outdated text in `src/app/page.tsx` |

## 13. Making common changes

| Change | Where |
| --- | --- |
| Restaurant name, address and GSTIN | `src/lib/constants.ts`, `src/lib/customer/config.ts`, `src/components/admin/Sidebar.tsx` and `src/app/layout.tsx` |
| GST rate | `GST_RATE_BPS`. Existing bills do not change |
| Receipt access time | `PAID_ACCESS_WINDOW_MINUTES` in `src/lib/constants.ts` |
| Gemini model | `src/app/api/admin/analytics/insights/route.ts` |
| Quantity or note limits | `src/lib/constants.ts`, the `order_items` constraints **and** `place_customer_order` |

**Adding an admin page**
1. Create it in `src/app/admin/` and call `requirePageRole`.
2. Add it to the sidebar, and to `src/lib/roles.ts` if waiters need it.
3. Call `requireRole` in each of its API routes.

**Changing the database**
1. Add a new numbered migration instead of editing an old one.
2. Enable RLS and add policies for any new table.
3. For new functions, check the role inside and revoke `execute` from `public` and `anon`.
4. Update `src/types/database.ts`.

**Before releasing**, run `npx tsc --noEmit` and `npm run build`, then complete the full order flow in the README.
