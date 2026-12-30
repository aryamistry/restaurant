# QR Restaurant Ordering and Management System

A web app that runs a restaurant's full table service. Customers scan a QR code at their table to order and follow their food, the kitchen works from a live screen, and staff handle tables, billing, menu and stock.

The demo restaurant is called **SpiceCraft Bistro**. Its address, phone number and GSTIN are placeholders.

For architecture, database, API and security details, see the [technical documentation](docs/TECHNICAL_DOCUMENTATION.md).

## Features

**Customer** (phone, no login)
- Browse, search and filter the menu, and save favourites
- Get dish suggestions, build a meal, or use "Surprise me"
- Order with quantities and a note for each item
- Track each order live, add more items, and see the bill
- Each table has its own animated mascot

**Kitchen**
- Live cards showing table, items, notes and elapsed time
- Move each ticket through Accept, Preparing and Ready

**Admin and waiter**
- Table status, QR codes, and approval of new customer devices
- Orders, GST bills, printable invoices, and cash or UPI payment recording

**Admin only**
- Dashboard, menu, inventory and recipes
- Low-stock alerts, with stock deducted automatically when the kitchen accepts a ticket
- Sales, peak hours and reorder advice, optionally written up by Gemini
- Staff accounts: add, edit, deactivate, reset password, delete

## How an order works

1. The customer scans the table QR and places an order.
2. A new device's first order is **held** until an admin or waiter confirms it.
3. The kitchen accepts it (stock is deducted), prepares it, and marks it ready.
4. Staff mark it served, generate the GST bill, and record the payment.
5. The table becomes available and **gets a new QR code**.

A kitchen ticket is called a **KOT** (kitchen order ticket). One table visit can have several.

> **Important:** a table's QR code stops working once its bill is paid. Show or print the new code from **Admin → Tables** before the next guests order.

## Tech stack

Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4, Framer Motion, Supabase (PostgreSQL, Auth, Realtime), and the Gemini API (optional).

## Getting started

### You need
- Node.js 20 or later, with npm
- A [Supabase](https://supabase.com) project
- A Gemini API key (optional)

### 1. Install

```bash
npm install
```

### 2. Set the environment variables

Copy the example file, then fill in your values:

```bash
cp .env.example .env.local
```

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase public (anon) key |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-only key with full database access. Keep it secret |
| `NEXT_PUBLIC_APP_URL` | In production | Base URL used in QR codes |
| `GST_RATE_BPS` | No | GST in basis points. The default, `500`, is 5% |
| `GEMINI_API_KEY` | No | Enables AI-written stock advice |
| `SEED_ADMIN_*`, `SEED_WAITER_*`, `SEED_KITCHEN_*` | For step 4 | Name, email and password of the first staff accounts |

Never commit `.env.local`. Git already ignores it.

### 3. Set up the database

In the Supabase SQL Editor, run these files **in order**:

1. `supabase/migrations/001_initial_schema.sql`
2. `supabase/migrations/002_rotate_qr_after_payment.sql`
3. `supabase/migrations/003_ingredient_units.sql`
4. `supabase/migrations/004_waiter_role.sql`
5. `supabase/migrations/005_staff_management.sql`
6. `supabase/seed.sql` (demo data: 8 tables, 14 dishes, 15 ingredients, recipes, and 7 days of sample stock usage)

If you re-run a migration, re-run every later one too, because later files redefine some of the same functions.

### 4. Create the staff accounts

Replace the example passwords in `.env.local` first, then run:

```bash
npm run seed:staff
```

This creates one admin, one waiter and one kitchen account. If an email already exists, its password is reset to the value in `.env.local`.

### 5. Start the app

```bash
npm run dev
```

Open <http://localhost:3000>.

## Main pages

| Path | Who | Purpose |
| --- | --- | --- |
| `/t/[qrToken]` | Customers | Menu, ordering and tracking |
| `/login` | Staff | Sign in |
| `/kitchen` | Admin, kitchen | Kitchen screen |
| `/admin` | Admin | Dashboard |
| `/admin/tables`, `/admin/orders`, `/admin/billing` | Admin, waiter | Table service |
| `/admin/menu`, `/admin/inventory`, `/admin/analytics`, `/admin/staff` | Admin | Management |

To open the customer page, sign in as admin, go to **Tables**, and open a table's QR code.

### Testing on a phone

`localhost` links do not work on another device. Connect the phone to the same network, set `NEXT_PUBLIC_APP_URL` to your computer's address (for example `http://192.168.1.20:3000`), restart the server, and scan the QR code again.

## Try the full flow

1. Scan a table's QR code and order **Paneer Tikka** with a note.
2. In **Admin → Tables**, confirm the device.
3. In **Kitchen**, press Accept, Preparing, then Ready, and watch the phone update.
4. In **Admin → Orders**, mark the ticket served.
5. In **Admin → Billing**, generate the bill and mark it paid.
6. Check the low-stock alert. With fresh seed data, one paneer dish takes paneer below its limit.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm start` | Run the production build |
| `npm run seed:staff` | Create or update the first staff accounts |
| `npx tsc --noEmit` | Check types |

`npm run lint` is defined, but ESLint is not installed or configured yet. The project has no automated tests.

## Deployment

The app is designed for Vercel, and runs on any host that supports Next.js.

1. Import the repository and set the environment variables. The `SEED_*` values are not needed on the host.
2. Set `NEXT_PUBLIC_APP_URL` to the public address **before building**, because `NEXT_PUBLIC_` values are fixed at build time.
3. Run the migrations on the production Supabase project.
4. Create new QR codes from the deployed site.

Before real use, replace the placeholder restaurant details in `src/lib/constants.ts` and read the [known limitations](docs/TECHNICAL_DOCUMENTATION.md#12-known-limitations).

## Project structure

```text
docs/               Technical documentation
public/mascots/     Mascot images
scripts/            Staff account seeding
src/app/            Pages and API routes
src/components/     UI for admin, kitchen, customer, auth and shared parts
src/lib/            Auth, validation, data access and helpers
src/types/          Shared TypeScript types
supabase/           Database migrations and demo data
```

## Troubleshooting

| Problem | What to check |
| --- | --- |
| "Missing NEXT_PUBLIC_SUPABASE_URL..." | `.env.local` is in this folder and complete. Restart the server after editing it |
| "This QR code has expired" | The table's last bill was paid. Get the new code from **Admin → Tables** |
| "This account does not have staff access" | The login has no staff profile. Run `npm run seed:staff`, or add the person in **Admin → Staff** |
| A function or column is missing | Run all five migrations in order |
| Customer's order is not in the kitchen | Confirm the device in **Admin → Tables** |
| Stock does not go down | The dish needs a recipe in **Admin → Inventory** |
| "permission denied for table" | See [database grants](docs/TECHNICAL_DOCUMENTATION.md#database-grants) |
