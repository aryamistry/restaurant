-- QR Restaurant Ordering and Management System
-- Migration 005: Active/inactive staff, and never fewer than one active admin
--
-- Safe to re-run. If you ever re-run an earlier migration, re-run every later
-- one after it, in order, because later files redefine some of its functions.

alter table public.staff_profiles
  add column if not exists active boolean not null default true;

-- ---------------------------------------------------------------------------
-- 1. Role helpers: inactive staff have no role at all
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
      and active
      and role in ('admin', 'waiter', 'kitchen')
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
      and active
      and role = 'admin'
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
      and active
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
      and active
      and role in ('admin', 'kitchen')
  );
$$;

-- ---------------------------------------------------------------------------
-- 2. Protect admin access, however the row is changed
-- ---------------------------------------------------------------------------

-- Runs for the app, the SQL editor, and deletes that cascade from auth.users.
create or replace function public.protect_admin_access()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Only losing an active admin matters here
  if old.role <> 'admin' or not old.active then
    return null;
  end if;
  if tg_op = 'UPDATE' and new.role = 'admin' and new.active and new.user_id = old.user_id then
    return null;
  end if;

  if old.user_id = auth.uid() then
    raise exception 'CANNOT_CHANGE_SELF';
  end if;

  -- One such change at a time. The check below then sees what the previous one
  -- committed, so two admins removing each other cannot both succeed.
  perform pg_advisory_xact_lock(hashtext('public.staff_profiles:active_admin'));

  if not exists (
    select 1 from public.staff_profiles where role = 'admin' and active
  ) then
    raise exception 'LAST_ACTIVE_ADMIN';
  end if;

  return null;
end;
$$;

revoke all on function public.protect_admin_access() from public, anon, authenticated;

drop trigger if exists staff_profiles_protect_admin on public.staff_profiles;
create trigger staff_profiles_protect_admin
  after update or delete on public.staff_profiles
  for each row
  execute function public.protect_admin_access();
