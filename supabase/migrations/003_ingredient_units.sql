-- QR Restaurant Ordering and Management System
-- Migration 003: Ingredient units are only Kg, g, L or ml
--
-- Safe to re-run. If you ever re-run an earlier migration, re-run every later
-- one after it, in order, because later files redefine some of its functions.
--
-- If this stops with UNSUPPORTED_UNITS, nothing has been changed. Correct the
-- listed ingredients by hand (unit, stock, low limit, recipes), then run it again.

-- ---------------------------------------------------------------------------
-- 1. Normalize spelling, refuse anything else, then constrain the column
-- ---------------------------------------------------------------------------

do $$
declare
  v_unsupported text;
begin
  lock table public.ingredients in share row exclusive mode;

  create temporary table unit_spellings (spelling text primary key, unit text not null)
    on commit drop;
  insert into unit_spellings (spelling, unit) values
    ('kg', 'Kg'), ('kgs', 'Kg'), ('kilo', 'Kg'), ('kilos', 'Kg'),
    ('kilogram', 'Kg'), ('kilograms', 'Kg'), ('kilogramme', 'Kg'), ('kilogrammes', 'Kg'),
    ('g', 'g'), ('gm', 'g'), ('gms', 'g'), ('gr', 'g'), ('gram', 'g'), ('grams', 'g'),
    ('gramme', 'g'), ('grammes', 'g'),
    ('l', 'L'), ('lt', 'L'), ('ltr', 'L'), ('ltrs', 'L'), ('liter', 'L'), ('liters', 'L'),
    ('litre', 'L'), ('litres', 'L'),
    ('ml', 'ml'), ('mls', 'ml'), ('milliliter', 'ml'), ('milliliters', 'ml'),
    ('millilitre', 'ml'), ('millilitres', 'ml');

  select string_agg(format('%s (%s)', i.name, i.unit), ', ' order by i.name)
  into v_unsupported
  from public.ingredients i
  where not exists (
    select 1 from unit_spellings s where s.spelling = rtrim(lower(trim(i.unit)), '.')
  );

  if v_unsupported is not null then
    raise exception 'UNSUPPORTED_UNITS: only Kg, g, L and ml are allowed. Fix these ingredients first: %', v_unsupported;
  end if;

  update public.ingredients i
  set unit = s.unit
  from unit_spellings s
  where s.spelling = rtrim(lower(trim(i.unit)), '.')
    and i.unit <> s.unit;

  drop table unit_spellings;

  alter table public.ingredients drop constraint if exists ingredients_unit_check;
  alter table public.ingredients
    add constraint ingredients_unit_check check (unit in ('Kg', 'g', 'L', 'ml'));
end $$;

-- A plain UPDATE must not change a unit without converting recipes and stock
-- history, so signed-in users may update every column except unit directly.
revoke update on public.ingredients from authenticated;
grant update (name, quantity, low_limit, updated_at) on public.ingredients to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Admin: edit an ingredient, converting everything stored in its unit
-- ---------------------------------------------------------------------------

-- A null argument means "not part of this edit". p_quantity and p_low_limit are
-- always read as already being in the unit the ingredient ends up with.
create or replace function public.admin_update_ingredient(
  p_ingredient_id uuid,
  p_name text default null,
  p_unit text default null,
  p_quantity numeric default null,
  p_low_limit numeric default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ing public.ingredients%rowtype;
  v_unit text;
  v_factor numeric := 1;
  v_quantity numeric;
  v_low_limit numeric;
  v_delta numeric;
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;

  if p_unit is not null and p_unit not in ('Kg', 'g', 'L', 'ml') then
    raise exception 'INVALID_UNIT';
  end if;

  -- kitchen_advance_kot takes this same lock before it reads recipes, so an
  -- order is deducted entirely before or entirely after a unit change.
  select * into v_ing
  from public.ingredients
  where id = p_ingredient_id
  for update;

  if not found then
    raise exception 'INGREDIENT_NOT_FOUND';
  end if;

  v_unit := coalesce(p_unit, v_ing.unit);

  if v_unit <> v_ing.unit then
    if (v_ing.unit, v_unit) in (('Kg', 'g'), ('L', 'ml')) then
      v_factor := 1000;
    elsif (v_ing.unit, v_unit) in (('g', 'Kg'), ('ml', 'L')) then
      v_factor := 0.001;
    elsif exists (select 1 from public.recipe_items where ingredient_id = v_ing.id)
       or exists (select 1 from public.stock_movements where ingredient_id = v_ing.id) then
      raise exception 'UNIT_KIND_CHANGE_BLOCKED';
    end if;
  end if;

  v_quantity := v_ing.quantity * v_factor;
  v_low_limit := coalesce(p_low_limit, v_ing.low_limit * v_factor);

  if v_factor <> 1 then
    if v_quantity <> round(v_quantity, 3)
       or v_low_limit <> round(v_low_limit, 3)
       or exists (
         select 1 from public.recipe_items
         where ingredient_id = v_ing.id
           and quantity_used * v_factor <> round(quantity_used * v_factor, 3)
       )
       or exists (
         select 1 from public.stock_movements
         where ingredient_id = v_ing.id
           and change * v_factor <> round(change * v_factor, 3)
       ) then
      raise exception 'UNIT_ROUNDING_LOSS';
    end if;

    update public.recipe_items
    set quantity_used = quantity_used * v_factor
    where ingredient_id = v_ing.id;

    update public.stock_movements
    set change = change * v_factor
    where ingredient_id = v_ing.id;
  end if;

  v_delta := round(coalesce(p_quantity, v_quantity), 3) - v_quantity;

  update public.ingredients
  set name = coalesce(p_name, name),
      unit = v_unit,
      quantity = v_quantity + v_delta,
      low_limit = v_low_limit,
      updated_at = now()
  where id = v_ing.id
  returning * into v_ing;

  if v_delta <> 0 then
    insert into public.stock_movements (ingredient_id, kot_id, change, is_sample)
    values (v_ing.id, null, v_delta, false);
  end if;

  return to_jsonb(v_ing);
end;
$$;

revoke all on function public.admin_update_ingredient(uuid, text, text, numeric, numeric) from public, anon;
grant execute on function public.admin_update_ingredient(uuid, text, text, numeric, numeric) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. Kitchen: lock ingredients before reading recipes (rest unchanged from 001)
-- ---------------------------------------------------------------------------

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

revoke all on function public.kitchen_advance_kot(uuid, text) from public, anon;
grant execute on function public.kitchen_advance_kot(uuid, text) to authenticated, service_role;
