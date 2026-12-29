-- QR Restaurant Ordering and Management System
-- Migration 001: Schema, constraints, RLS, Realtime, and atomic RPCs

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------------

create table if not exists public.staff_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text not null,
  role text not null check (role in ('admin', 'kitchen')),
  created_at timestamptz not null default now()
);

create table if not exists public.dining_tables (
  id uuid primary key default gen_random_uuid(),
  number integer not null unique check (number > 0),
  qr_token text not null unique default encode(gen_random_bytes(16), 'hex'),
  created_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.menu_items (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete restrict,
  name text not null,
  description text not null default '',
  image_url text,
  price_paise integer not null check (price_paise >= 0),
  available boolean not null default true,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists menu_items_category_idx on public.menu_items (category_id);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null references public.dining_tables (id) on delete restrict,
  status text not null default 'pending'
    check (status in ('pending', 'open', 'billed', 'paid', 'cancelled')),
  invoice_no text unique,
  subtotal_paise integer check (subtotal_paise is null or subtotal_paise >= 0),
  cgst_paise integer check (cgst_paise is null or cgst_paise >= 0),
  sgst_paise integer check (sgst_paise is null or sgst_paise >= 0),
  total_paise integer check (total_paise is null or total_paise >= 0),
  payment_method text check (payment_method is null or payment_method in ('cash', 'upi')),
  created_at timestamptz not null default now(),
  billed_at timestamptz,
  paid_at timestamptz
);

-- At most one active (unclosed) order per table
create unique index if not exists orders_one_active_per_table
  on public.orders (table_id)
  where status in ('pending', 'open', 'billed');

create index if not exists orders_status_created_idx on public.orders (status, created_at desc);
create index if not exists orders_paid_at_idx on public.orders (paid_at desc) where paid_at is not null;

create table if not exists public.order_devices (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  token_hash text not null,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'rejected')),
  created_at timestamptz not null default now(),
  unique (order_id, token_hash)
);

create index if not exists order_devices_order_status_idx on public.order_devices (order_id, status);
create index if not exists order_devices_token_hash_idx on public.order_devices (token_hash);

create table if not exists public.kots (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  device_id uuid not null references public.order_devices (id) on delete restrict,
  kot_no integer not null check (kot_no > 0),
  status text not null default 'held'
    check (status in ('held', 'new', 'accepted', 'preparing', 'ready', 'served', 'cancelled')),
  request_id text not null unique,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (order_id, kot_no)
);

create index if not exists kots_status_created_idx on public.kots (status, created_at asc);
create index if not exists kots_order_idx on public.kots (order_id);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  kot_id uuid not null references public.kots (id) on delete cascade,
  menu_item_id uuid not null references public.menu_items (id) on delete restrict,
  name text not null,
  price_paise integer not null check (price_paise >= 0),
  quantity integer not null check (quantity between 1 and 20),
  note text not null default '' check (char_length(note) <= 200)
);

create index if not exists order_items_kot_idx on public.order_items (kot_id);

create table if not exists public.ingredients (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  quantity numeric(12, 3) not null default 0,
  unit text not null,
  low_limit numeric(12, 3) not null default 0 check (low_limit >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.recipe_items (
  menu_item_id uuid not null references public.menu_items (id) on delete cascade,
  ingredient_id uuid not null references public.ingredients (id) on delete restrict,
  quantity_used numeric(12, 3) not null check (quantity_used > 0),
  primary key (menu_item_id, ingredient_id)
);

create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  ingredient_id uuid not null references public.ingredients (id) on delete restrict,
  kot_id uuid references public.kots (id) on delete set null,
  change numeric(12, 3) not null,
  created_at timestamptz not null default now(),
  is_sample boolean not null default false
);

-- Guarantees stock is deducted at most once per ingredient per KOT
create unique index if not exists stock_movements_unique_kot_ingredient
  on public.stock_movements (kot_id, ingredient_id)
  where kot_id is not null;

create index if not exists stock_movements_ingredient_created_idx
  on public.stock_movements (ingredient_id, created_at desc);

-- Sequential invoice numbering
create sequence if not exists public.invoice_no_seq start 1;

-- ---------------------------------------------------------------------------
-- 2. Role helpers
-- ---------------------------------------------------------------------------

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.staff_profiles
    where user_id = auth.uid()
      and role in ('admin', 'kitchen')
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.staff_profiles
    where user_id = auth.uid()
      and role = 'admin'
  );
$$;

-- ---------------------------------------------------------------------------
-- 3. Row Level Security (anon has zero direct access)
-- ---------------------------------------------------------------------------

alter table public.staff_profiles enable row level security;
alter table public.dining_tables enable row level security;
alter table public.categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_devices enable row level security;
alter table public.kots enable row level security;
alter table public.order_items enable row level security;
alter table public.ingredients enable row level security;
alter table public.recipe_items enable row level security;
alter table public.stock_movements enable row level security;

-- staff_profiles
drop policy if exists staff_profiles_select_self_or_admin on public.staff_profiles;
create policy staff_profiles_select_self_or_admin
  on public.staff_profiles for select
  to authenticated
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists staff_profiles_admin_write on public.staff_profiles;
create policy staff_profiles_admin_write
  on public.staff_profiles for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- dining_tables
drop policy if exists dining_tables_staff_select on public.dining_tables;
create policy dining_tables_staff_select
  on public.dining_tables for select
  to authenticated
  using (public.is_staff());

drop policy if exists dining_tables_admin_write on public.dining_tables;
create policy dining_tables_admin_write
  on public.dining_tables for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- categories
drop policy if exists categories_staff_select on public.categories;
create policy categories_staff_select
  on public.categories for select
  to authenticated
  using (public.is_staff());

drop policy if exists categories_admin_write on public.categories;
create policy categories_admin_write
  on public.categories for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- menu_items
drop policy if exists menu_items_staff_select on public.menu_items;
create policy menu_items_staff_select
  on public.menu_items for select
  to authenticated
  using (public.is_staff());

drop policy if exists menu_items_admin_write on public.menu_items;
create policy menu_items_admin_write
  on public.menu_items for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- orders / order_devices / kots / order_items (read by staff; mutate via RPCs only)
drop policy if exists orders_staff_select on public.orders;
create policy orders_staff_select
  on public.orders for select
  to authenticated
  using (public.is_staff());

drop policy if exists order_devices_staff_select on public.order_devices;
create policy order_devices_staff_select
  on public.order_devices for select
  to authenticated
  using (public.is_staff());

drop policy if exists kots_staff_select on public.kots;
create policy kots_staff_select
  on public.kots for select
  to authenticated
  using (public.is_staff());

drop policy if exists order_items_staff_select on public.order_items;
create policy order_items_staff_select
  on public.order_items for select
  to authenticated
  using (public.is_staff());

-- ingredients / recipe_items / stock_movements (admin only)
drop policy if exists ingredients_admin_all on public.ingredients;
create policy ingredients_admin_all
  on public.ingredients for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists recipe_items_admin_all on public.recipe_items;
create policy recipe_items_admin_all
  on public.recipe_items for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists stock_movements_admin_select on public.stock_movements;
create policy stock_movements_admin_select
  on public.stock_movements for select
  to authenticated
  using (public.is_admin());

drop policy if exists stock_movements_admin_insert on public.stock_movements;
create policy stock_movements_admin_insert
  on public.stock_movements for insert
  to authenticated
  with check (public.is_admin());

-- Explicit defense-in-depth revokes for anon
revoke all on all tables in schema public from anon;

-- ---------------------------------------------------------------------------
-- 4. Atomic RPCs (enforce forward-only transitions & exact-once deduction)
-- ---------------------------------------------------------------------------

-- Customer order placement (service_role ONLY — called from Next.js Route Handler)
create or replace function public.place_customer_order(
  p_qr_token text,
  p_token_hash text,
  p_request_id text,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_table public.dining_tables%rowtype;
  v_order public.orders%rowtype;
  v_device public.order_devices%rowtype;
  v_existing_kot public.kots%rowtype;
  v_kot_id uuid;
  v_kot_no integer;
  v_kot_status text;
  v_item jsonb;
  v_menu_item public.menu_items%rowtype;
  v_menu_item_id uuid;
  v_qty integer;
  v_note text;
begin
  if p_qr_token is null or char_length(trim(p_qr_token)) = 0 then
    raise exception 'INVALID_QR_TOKEN';
  end if;
  if p_token_hash is null or char_length(p_token_hash) < 32 then
    raise exception 'INVALID_DEVICE_TOKEN';
  end if;
  if p_request_id is null or char_length(trim(p_request_id)) < 8 or char_length(p_request_id) > 128 then
    raise exception 'INVALID_REQUEST_ID';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'EMPTY_CART';
  end if;

  -- Lock table row to serialize concurrent submissions for the same table
  select * into v_table
  from public.dining_tables
  where qr_token = p_qr_token
  for update;

  if not found then
    raise exception 'TABLE_NOT_FOUND';
  end if;

  -- Idempotency check (handles double-taps & network retries)
  select * into v_existing_kot
  from public.kots
  where request_id = p_request_id;

  if found then
    select * into v_order from public.orders where id = v_existing_kot.order_id;
    select * into v_device from public.order_devices where id = v_existing_kot.device_id;

    if v_order.table_id <> v_table.id or v_device.token_hash <> p_token_hash then
      raise exception 'REQUEST_ID_CONFLICT';
    end if;

    return jsonb_build_object(
      'duplicate', true,
      'order_id', v_order.id,
      'order_status', v_order.status,
      'device_status', v_device.status,
      'kot_id', v_existing_kot.id,
      'kot_no', v_existing_kot.kot_no,
      'kot_status', v_existing_kot.status
    );
  end if;

  -- Find active order for table (if any)
  select * into v_order
  from public.orders
  where table_id = v_table.id
    and status in ('pending', 'open', 'billed')
  for update;

  if found then
    if v_order.status = 'billed' then
      raise exception 'ORDER_ALREADY_BILLED';
    end if;

    select * into v_device
    from public.order_devices
    where order_id = v_order.id
      and token_hash = p_token_hash
    for update;

    if found then
      if v_device.status = 'rejected' then
        raise exception 'DEVICE_REJECTED';
      elsif v_device.status = 'pending' then
        raise exception 'DEVICE_PENDING_CONFIRMATION';
      end if;
    else
      insert into public.order_devices (order_id, token_hash, status)
      values (v_order.id, p_token_hash, 'pending')
      returning * into v_device;
    end if;
  else
    insert into public.orders (table_id, status)
    values (v_table.id, 'pending')
    returning * into v_order;

    insert into public.order_devices (order_id, token_hash, status)
    values (v_order.id, p_token_hash, 'pending')
    returning * into v_device;
  end if;

  -- Validate every item before creating KOT
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    begin
      v_menu_item_id := (v_item->>'menuItemId')::uuid;
    exception when others then
      raise exception 'INVALID_MENU_ITEM';
    end;

    if jsonb_typeof(v_item->'quantity') <> 'number' then
      raise exception 'INVALID_QUANTITY';
    end if;
    v_qty := (v_item->>'quantity')::integer;
    if v_qty < 1 or v_qty > 20 then
      raise exception 'INVALID_QUANTITY';
    end if;

    v_note := trim(coalesce(v_item->>'note', ''));
    if char_length(v_note) > 200 then
      raise exception 'NOTE_TOO_LONG';
    end if;

    select * into v_menu_item
    from public.menu_items
    where id = v_menu_item_id
    for share;

    if not found or v_menu_item.archived then
      raise exception 'ITEM_NOT_FOUND';
    end if;

    if not v_menu_item.available then
      raise exception 'ITEM_SOLD_OUT:%', v_menu_item.name;
    end if;
  end loop;

  select coalesce(max(kot_no), 0) + 1 into v_kot_no
  from public.kots
  where order_id = v_order.id;

  v_kot_status := case when v_device.status = 'confirmed' then 'new' else 'held' end;

  insert into public.kots (order_id, device_id, kot_no, status, request_id)
  values (v_order.id, v_device.id, v_kot_no, v_kot_status, p_request_id)
  returning id into v_kot_id;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_menu_item_id := (v_item->>'menuItemId')::uuid;
    v_qty := (v_item->>'quantity')::integer;
    v_note := trim(coalesce(v_item->>'note', ''));

    select * into v_menu_item
    from public.menu_items
    where id = v_menu_item_id;

    insert into public.order_items (kot_id, menu_item_id, name, price_paise, quantity, note)
    values (v_kot_id, v_menu_item.id, v_menu_item.name, v_menu_item.price_paise, v_qty, v_note);
  end loop;

  return jsonb_build_object(
    'duplicate', false,
    'order_id', v_order.id,
    'order_status', v_order.status,
    'device_status', v_device.status,
    'kot_id', v_kot_id,
    'kot_no', v_kot_no,
    'kot_status', v_kot_status
  );
end;
$$;

-- Admin: confirm a pending device and release its held KOT(s) to the kitchen
create or replace function public.admin_confirm_device(p_device_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_device public.order_devices%rowtype;
  v_order public.orders%rowtype;
  v_released integer;
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;

  select * into v_device
  from public.order_devices
  where id = p_device_id
  for update;

  if not found then
    raise exception 'DEVICE_NOT_FOUND';
  end if;

  if v_device.status <> 'pending' then
    raise exception 'INVALID_DEVICE_TRANSITION';
  end if;

  select * into v_order
  from public.orders
  where id = v_device.order_id
  for update;

  if v_order.status not in ('pending', 'open') then
    raise exception 'ORDER_CLOSED';
  end if;

  update public.order_devices
  set status = 'confirmed'
  where id = v_device.id;

  update public.kots
  set status = 'new', updated_at = now()
  where device_id = v_device.id
    and status = 'held';
  get diagnostics v_released = row_count;

  if v_order.status = 'pending' then
    update public.orders
    set status = 'open'
    where id = v_order.id;
  end if;

  return jsonb_build_object(
    'order_id', v_order.id,
    'device_id', v_device.id,
    'released_kots', v_released
  );
end;
$$;

-- Admin: reject a pending device and cancel its held KOT(s)
create or replace function public.admin_reject_device(p_device_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_device public.order_devices%rowtype;
  v_order public.orders%rowtype;
  v_remaining_active integer;
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;

  select * into v_device
  from public.order_devices
  where id = p_device_id
  for update;

  if not found then
    raise exception 'DEVICE_NOT_FOUND';
  end if;

  if v_device.status <> 'pending' then
    raise exception 'INVALID_DEVICE_TRANSITION';
  end if;

  select * into v_order
  from public.orders
  where id = v_device.order_id
  for update;

  if v_order.status not in ('pending', 'open') then
    raise exception 'ORDER_CLOSED';
  end if;

  update public.order_devices
  set status = 'rejected'
  where id = v_device.id;

  update public.kots
  set status = 'cancelled', updated_at = now()
  where device_id = v_device.id
    and status = 'held';

  if v_order.status = 'pending' then
    select count(*) into v_remaining_active
    from public.kots
    where order_id = v_order.id
      and status <> 'cancelled';

    if v_remaining_active = 0 then
      update public.orders
      set status = 'cancelled'
      where id = v_order.id;
    end if;
  end if;

  return jsonb_build_object(
    'order_id', v_order.id,
    'device_id', v_device.id,
    'order_cancelled', (v_order.status = 'pending' and v_remaining_active = 0)
  );
end;
$$;

-- Kitchen or Admin: forward-only KOT advancement + exact-once stock deduction on accept
create or replace function public.kitchen_advance_kot(p_kot_id uuid, p_next_status text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kot public.kots%rowtype;
  v_deducted_count integer := 0;
  v_low_stock jsonb;
begin
  if not public.is_staff() then
    raise exception 'FORBIDDEN';
  end if;

  select * into v_kot
  from public.kots
  where id = p_kot_id
  for update;

  if not found then
    raise exception 'KOT_NOT_FOUND';
  end if;

  if not (
    (v_kot.status = 'new' and p_next_status = 'accepted') or
    (v_kot.status = 'accepted' and p_next_status = 'preparing') or
    (v_kot.status = 'preparing' and p_next_status = 'ready')
  ) then
    raise exception 'INVALID_KOT_TRANSITION:%->%', v_kot.status, p_next_status;
  end if;

  if p_next_status = 'accepted' then
    update public.kots
    set status = 'accepted',
        accepted_at = coalesce(accepted_at, now()),
        updated_at = now()
    where id = v_kot.id;

    -- Insert stock movements first with unique (kot_id, ingredient_id) guard,
    -- then deduct ONLY the newly inserted rows in this same transaction.
    with usage as (
      select
        ri.ingredient_id,
        sum(oi.quantity * ri.quantity_used)::numeric(12, 3) as total_used
      from public.order_items oi
      join public.recipe_items ri on ri.menu_item_id = oi.menu_item_id
      where oi.kot_id = v_kot.id
      group by ri.ingredient_id
    ),
    inserted as (
      insert into public.stock_movements (ingredient_id, kot_id, change, is_sample)
      select ingredient_id, v_kot.id, -total_used, false
      from usage
      on conflict (kot_id, ingredient_id) where kot_id is not null do nothing
      returning ingredient_id, change
    ),
    updated as (
      update public.ingredients ing
      set quantity = ing.quantity + ins.change,
          updated_at = now()
      from inserted ins
      where ing.id = ins.ingredient_id
      returning ing.id, ing.name, ing.quantity, ing.unit, ing.low_limit
    )
    select count(*) into v_deducted_count from updated;
  else
    update public.kots
    set status = p_next_status,
        updated_at = now()
    where id = v_kot.id;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', id, 'name', name, 'quantity', quantity, 'unit', unit, 'low_limit', low_limit
  )), '[]'::jsonb)
  into v_low_stock
  from public.ingredients
  where quantity <= low_limit;

  return jsonb_build_object(
    'kot_id', v_kot.id,
    'status', p_next_status,
    'deducted_ingredients', v_deducted_count,
    'low_stock_count', jsonb_array_length(v_low_stock)
  );
end;
$$;

-- Admin: mark ready KOT as served
create or replace function public.admin_mark_kot_served(p_kot_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kot public.kots%rowtype;
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;

  select * into v_kot
  from public.kots
  where id = p_kot_id
  for update;

  if not found then
    raise exception 'KOT_NOT_FOUND';
  end if;

  if v_kot.status <> 'ready' then
    raise exception 'INVALID_KOT_TRANSITION:%->served', v_kot.status;
  end if;

  update public.kots
  set status = 'served', updated_at = now()
  where id = v_kot.id;

  return jsonb_build_object('kot_id', v_kot.id, 'status', 'served');
end;
$$;

-- Admin: cancel KOT while held or new
create or replace function public.admin_cancel_kot(p_kot_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kot public.kots%rowtype;
  v_order public.orders%rowtype;
  v_remaining integer;
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;

  select * into v_kot
  from public.kots
  where id = p_kot_id
  for update;

  if not found then
    raise exception 'KOT_NOT_FOUND';
  end if;

  if v_kot.status not in ('held', 'new') then
    raise exception 'CANNOT_CANCEL_KOT_STATUS:%', v_kot.status;
  end if;

  select * into v_order
  from public.orders
  where id = v_kot.order_id
  for update;

  if v_order.status not in ('pending', 'open') then
    raise exception 'ORDER_CLOSED';
  end if;

  update public.kots
  set status = 'cancelled', updated_at = now()
  where id = v_kot.id;

  select count(*) into v_remaining
  from public.kots
  where order_id = v_order.id
    and status <> 'cancelled';

  if v_remaining = 0 then
    update public.orders
    set status = 'cancelled'
    where id = v_order.id;
  end if;

  return jsonb_build_object(
    'kot_id', v_kot.id,
    'status', 'cancelled',
    'order_cancelled', (v_remaining = 0)
  );
end;
$$;

-- Admin: generate GST bill from served KOT items
create or replace function public.admin_generate_bill(p_order_id uuid, p_gst_bps integer default 500)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_unready integer;
  v_served integer;
  v_subtotal integer;
  v_cgst integer;
  v_sgst integer;
  v_total integer;
  v_invoice_no text;
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;

  if p_gst_bps is null or p_gst_bps < 0 or p_gst_bps > 5000 then
    raise exception 'INVALID_GST_RATE';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'ORDER_NOT_FOUND';
  end if;

  if v_order.status <> 'open' then
    raise exception 'INVALID_ORDER_STATUS_FOR_BILL:%', v_order.status;
  end if;

  select count(*) into v_unready
  from public.kots
  where order_id = v_order.id
    and status not in ('served', 'cancelled');

  if v_unready > 0 then
    raise exception 'KOTS_NOT_FINISHED';
  end if;

  select count(*) into v_served
  from public.kots
  where order_id = v_order.id
    and status = 'served';

  if v_served = 0 then
    raise exception 'NO_SERVED_KOTS';
  end if;

  select coalesce(sum(oi.price_paise * oi.quantity), 0)::integer
  into v_subtotal
  from public.order_items oi
  join public.kots k on k.id = oi.kot_id
  where k.order_id = v_order.id
    and k.status = 'served';

  v_cgst := round(v_subtotal * (p_gst_bps / 20000.0))::integer;
  v_sgst := round(v_subtotal * (p_gst_bps / 20000.0))::integer;
  v_total := v_subtotal + v_cgst + v_sgst;
  v_invoice_no := 'INV-' || lpad(nextval('public.invoice_no_seq')::text, 4, '0');

  update public.orders
  set status = 'billed',
      invoice_no = v_invoice_no,
      subtotal_paise = v_subtotal,
      cgst_paise = v_cgst,
      sgst_paise = v_sgst,
      total_paise = v_total,
      billed_at = now()
  where id = v_order.id;

  return jsonb_build_object(
    'order_id', v_order.id,
    'invoice_no', v_invoice_no,
    'subtotal_paise', v_subtotal,
    'cgst_paise', v_cgst,
    'sgst_paise', v_sgst,
    'total_paise', v_total
  );
end;
$$;

-- Admin: mark billed order as paid (cash or upi)
create or replace function public.admin_mark_paid(p_order_id uuid, p_payment_method text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;

  if p_payment_method not in ('cash', 'upi') then
    raise exception 'INVALID_PAYMENT_METHOD';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'ORDER_NOT_FOUND';
  end if;

  if v_order.status <> 'billed' then
    raise exception 'ORDER_NOT_BILLED';
  end if;

  update public.orders
  set status = 'paid',
      payment_method = p_payment_method,
      paid_at = now()
  where id = v_order.id;

  return jsonb_build_object(
    'order_id', v_order.id,
    'status', 'paid',
    'payment_method', p_payment_method
  );
end;
$$;

-- Lock down RPC execute privileges
revoke all on function public.place_customer_order(text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.place_customer_order(text, text, text, jsonb) to service_role;

revoke all on function public.admin_confirm_device(uuid) from public, anon;
grant execute on function public.admin_confirm_device(uuid) to authenticated, service_role;

revoke all on function public.admin_reject_device(uuid) from public, anon;
grant execute on function public.admin_reject_device(uuid) to authenticated, service_role;

revoke all on function public.kitchen_advance_kot(uuid, text) from public, anon;
grant execute on function public.kitchen_advance_kot(uuid, text) to authenticated, service_role;

revoke all on function public.admin_mark_kot_served(uuid) from public, anon;
grant execute on function public.admin_mark_kot_served(uuid) to authenticated, service_role;

revoke all on function public.admin_cancel_kot(uuid) from public, anon;
grant execute on function public.admin_cancel_kot(uuid) to authenticated, service_role;

revoke all on function public.admin_generate_bill(uuid, integer) from public, anon;
grant execute on function public.admin_generate_bill(uuid, integer) to authenticated, service_role;

revoke all on function public.admin_mark_paid(uuid, text) from public, anon;
grant execute on function public.admin_mark_paid(uuid, text) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 5. Realtime publication (authenticated staff only via RLS)
-- ---------------------------------------------------------------------------

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'orders'
  ) then
    alter publication supabase_realtime add table public.orders;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'kots'
  ) then
    alter publication supabase_realtime add table public.kots;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'order_devices'
  ) then
    alter publication supabase_realtime add table public.order_devices;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'ingredients'
  ) then
    alter publication supabase_realtime add table public.ingredients;
  end if;
end $$;
