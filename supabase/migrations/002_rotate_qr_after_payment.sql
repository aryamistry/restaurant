-- QR Restaurant Ordering and Management System
-- Migration 002: Give a table a new QR link as soon as its bill is paid
--
-- Safe to re-run. If you ever re-run an earlier migration, re-run every later
-- one after it, in order, because later files redefine some of its functions.

-- The link the order was placed on, kept only so the devices confirmed on that
-- order can still open their own receipt after the table has moved on.
alter table public.orders add column if not exists closed_qr_token text;

create unique index if not exists orders_closed_qr_token_key
  on public.orders (closed_qr_token)
  where closed_qr_token is not null;

-- Admin: mark billed order as paid (cash or upi) and rotate the table's QR link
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
  if not public.is_admin() then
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

revoke all on function public.admin_mark_paid(uuid, text) from public, anon;
grant execute on function public.admin_mark_paid(uuid, text) to authenticated, service_role;
