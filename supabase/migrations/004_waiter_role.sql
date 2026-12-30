-- QR Restaurant Ordering and Management System
-- Migration 004: Waiter role (tables, orders and billing only)
--
-- Safe to re-run. If you ever re-run an earlier migration, re-run every later
-- one after it, in order, because later files redefine some of its functions.

alter table public.staff_profiles drop constraint if exists staff_profiles_role_check;
alter table public.staff_profiles
  add constraint staff_profiles_role_check check (role in ('admin', 'waiter', 'kitchen'));

-- ---------------------------------------------------------------------------
-- 1. Role helpers
-- ---------------------------------------------------------------------------

-- Any staff member: may read tables, orders, devices and KOTs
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
      and role in ('admin', 'waiter', 'kitchen')
  );
$$;

-- Tables, orders and billing
create or replace function public.can_manage_floor()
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
      and role in ('admin', 'waiter')
  );
$$;

-- Kitchen screen
create or replace function public.can_use_kitchen()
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

-- ---------------------------------------------------------------------------
-- 2. The menu stays closed to waiters now that is_staff() includes them
-- ---------------------------------------------------------------------------

drop policy if exists categories_staff_select on public.categories;
create policy categories_staff_select
  on public.categories for select
  to authenticated
  using (public.can_use_kitchen());

drop policy if exists menu_items_staff_select on public.menu_items;
create policy menu_items_staff_select
  on public.menu_items for select
  to authenticated
  using (public.can_use_kitchen());

-- ---------------------------------------------------------------------------
-- 3. RPCs: only the role check changes, everything else is as before
-- ---------------------------------------------------------------------------

-- Admin or waiter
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
  if not public.can_manage_floor() then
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

-- Admin or waiter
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
  if not public.can_manage_floor() then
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

-- Admin or waiter
create or replace function public.admin_mark_kot_served(p_kot_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kot public.kots%rowtype;
begin
  if not public.can_manage_floor() then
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

-- Admin or waiter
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
  if not public.can_manage_floor() then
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

-- Admin or waiter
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
  if not public.can_manage_floor() then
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

-- Admin or waiter
create or replace function public.admin_mark_paid(p_order_id uuid, p_payment_method text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_table public.dining_tables%rowtype;
begin
  if not public.can_manage_floor() then
    raise exception 'FORBIDDEN';
  end if;

  if p_payment_method is null or p_payment_method not in ('cash', 'upi') then
    raise exception 'INVALID_PAYMENT_METHOD';
  end if;

  -- Lock the table BEFORE the order, the same way round as place_customer_order,
  -- so a payment and a customer order can never deadlock. An order waiting on
  -- this lock finds no table for the old link afterwards (TABLE_NOT_FOUND).
  select t.* into v_table
  from public.dining_tables t
  where t.id = (select o.table_id from public.orders o where o.id = p_order_id)
  for update;

  if not found then
    raise exception 'ORDER_NOT_FOUND';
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
      paid_at = now(),
      closed_qr_token = v_table.qr_token
  where id = v_order.id;

  -- The column default generates the token, so this function does not depend on
  -- which schema pgcrypto is installed in.
  update public.dining_tables
  set qr_token = default
  where id = v_table.id;

  return jsonb_build_object(
    'order_id', v_order.id,
    'table_id', v_table.id,
    'status', 'paid',
    'payment_method', p_payment_method
  );
end;
$$;

-- Admin or kitchen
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
  if not public.can_use_kitchen() then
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

    -- Wait for any unit change in progress, so the recipe amounts read below are
    -- in the same unit as the stock they are deducted from.
    perform 1
    from public.ingredients ing
    where ing.id in (
      select ri.ingredient_id
      from public.order_items oi
      join public.recipe_items ri on ri.menu_item_id = oi.menu_item_id
      where oi.kot_id = v_kot.id
    )
    order by ing.id
    for update;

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

revoke all on function public.admin_confirm_device(uuid) from public, anon;
grant execute on function public.admin_confirm_device(uuid) to authenticated, service_role;

revoke all on function public.admin_reject_device(uuid) from public, anon;
grant execute on function public.admin_reject_device(uuid) to authenticated, service_role;

revoke all on function public.admin_mark_kot_served(uuid) from public, anon;
grant execute on function public.admin_mark_kot_served(uuid) to authenticated, service_role;

revoke all on function public.admin_cancel_kot(uuid) from public, anon;
grant execute on function public.admin_cancel_kot(uuid) to authenticated, service_role;

revoke all on function public.admin_generate_bill(uuid, integer) from public, anon;
grant execute on function public.admin_generate_bill(uuid, integer) to authenticated, service_role;

revoke all on function public.admin_mark_paid(uuid, text) from public, anon;
grant execute on function public.admin_mark_paid(uuid, text) to authenticated, service_role;

revoke all on function public.kitchen_advance_kot(uuid, text) from public, anon;
grant execute on function public.kitchen_advance_kot(uuid, text) to authenticated, service_role;
