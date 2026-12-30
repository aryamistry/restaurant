-- QR Restaurant Ordering and Management System
-- Seed data: 8 tables, 4 categories, 14 dishes, ingredients, recipes,
-- and 7 days of labelled sample stock movements (is_sample = true).
-- Safe to re-run (idempotent).
--
-- Note: Paneer is intentionally seeded just above its low_limit (600g vs 500g)
-- so accepting a demo order containing Paneer Tikka or Butter Paneer triggers
-- the low-stock alert immediately!

-- 1. Dining tables (1..8)
insert into public.dining_tables (number)
select n from generate_series(1, 8) as n
on conflict (number) do nothing;

-- 2. Categories
insert into public.categories (name, sort_order) values
  ('Starters', 1),
  ('Mains', 2),
  ('Breads & Rice', 3),
  ('Drinks & Desserts', 4)
on conflict (name) do update set sort_order = excluded.sort_order;

-- 3. Menu items (14 dishes, INR paise)
with cat as (select id, name from public.categories)
insert into public.menu_items (category_id, name, description, price_paise, available, archived)
select c.id, v.name, v.description, v.price_paise, v.available, false
from (values
  ('Starters', 'Paneer Tikka', 'Char-grilled cottage cheese cubes marinated in yogurt and spices.', 28000, true),
  ('Starters', 'Crispy Corn', 'Golden fried sweet corn tossed with chilli, garlic, and scallions.', 22000, true),
  ('Starters', 'Veg Spring Rolls', 'Crisp rolls stuffed with wok-tossed vegetables and sweet chilli dip.', 21000, true),
  ('Starters', 'Tandoori Mushroom', 'Button mushrooms roasted in the clay oven with smoky herbs.', 26000, true),
  ('Mains', 'Butter Paneer', 'Soft paneer simmered in a rich tomato, butter, and cashew gravy.', 34000, true),
  ('Mains', 'Dal Makhani', 'Slow-cooked black lentils finished with cream and roasted cumin.', 29000, true),
  ('Mains', 'Kadai Veg', 'Seasonal vegetables stir-fried with crushed coriander and peppers.', 27000, true),
  ('Mains', 'Chana Masala', 'Spiced chickpea curry with tangy tomato and ginger juliennes.', 25000, true),
  ('Breads & Rice', 'Butter Naan', 'Soft leavened tandoori flatbread brushed with melted butter.', 6000, true),
  ('Breads & Rice', 'Garlic Naan', 'Tandoori naan topped with roasted garlic and fresh coriander.', 7500, true),
  ('Breads & Rice', 'Jeera Rice', 'Fragrant basmati rice tempered with toasted cumin seeds.', 16000, true),
  ('Breads & Rice', 'Veg Biryani', 'Aromatic saffron basmati rice layered with spiced vegetables.', 29000, true),
  ('Drinks & Desserts', 'Mango Lassi', 'Chilled creamy yogurt blended with ripe Alphonso mango.', 14000, true),
  ('Drinks & Desserts', 'Gulab Jamun', 'Warm milk dumplings soaked in cardamom rose syrup (2 pcs).', 12000, true)
) as v(category_name, name, description, price_paise, available)
join cat c on c.name = v.category_name
where not exists (
  select 1 from public.menu_items m where m.name = v.name and m.archived = false
);

-- 4. Ingredients
-- Paneer starts at 600g with low_limit 500g so one Paneer dish (150g–180g) triggers low stock!
insert into public.ingredients (name, quantity, unit, low_limit) values
  ('Paneer', 600, 'g', 500),
  ('Tomato Puree', 4500, 'ml', 1000),
  ('Butter', 1800, 'g', 400),
  ('Cream', 2000, 'ml', 500),
  ('Sweet Corn', 1600, 'g', 400),
  ('Mixed Vegetables', 3500, 'g', 800),
  ('Black Lentils', 2500, 'g', 500),
  ('Chickpeas', 2200, 'g', 500),
  ('Flour', 5000, 'g', 1000),
  ('Basmati Rice', 4000, 'g', 1000),
  ('Garlic', 900, 'g', 200),
  ('Mushrooms', 1400, 'g', 350),
  ('Mango Pulp', 1800, 'ml', 500),
  ('Yogurt', 2400, 'ml', 600),
  ('Milk Powder', 1200, 'g', 300)
on conflict (name) do nothing;

-- 5. Recipe mappings
with mappings(dish, ing, qty) as (values
  ('Paneer Tikka', 'Paneer', 150),
  ('Paneer Tikka', 'Yogurt', 60),
  ('Crispy Corn', 'Sweet Corn', 180),
  ('Crispy Corn', 'Garlic', 15),
  ('Veg Spring Rolls', 'Mixed Vegetables', 140),
  ('Veg Spring Rolls', 'Flour', 60),
  ('Tandoori Mushroom', 'Mushrooms', 180),
  ('Tandoori Mushroom', 'Yogurt', 50),
  ('Butter Paneer', 'Paneer', 180),
  ('Butter Paneer', 'Tomato Puree', 160),
  ('Butter Paneer', 'Butter', 35),
  ('Butter Paneer', 'Cream', 40),
  ('Dal Makhani', 'Black Lentils', 120),
  ('Dal Makhani', 'Butter', 30),
  ('Dal Makhani', 'Cream', 35),
  ('Kadai Veg', 'Mixed Vegetables', 220),
  ('Kadai Veg', 'Tomato Puree', 120),
  ('Chana Masala', 'Chickpeas', 150),
  ('Chana Masala', 'Tomato Puree', 120),
  ('Butter Naan', 'Flour', 90),
  ('Butter Naan', 'Butter', 15),
  ('Garlic Naan', 'Flour', 90),
  ('Garlic Naan', 'Butter', 15),
  ('Garlic Naan', 'Garlic', 12),
  ('Jeera Rice', 'Basmati Rice', 160),
  ('Veg Biryani', 'Basmati Rice', 180),
  ('Veg Biryani', 'Mixed Vegetables', 130),
  ('Veg Biryani', 'Yogurt', 40),
  ('Mango Lassi', 'Mango Pulp', 140),
  ('Mango Lassi', 'Yogurt', 120),
  ('Gulab Jamun', 'Milk Powder', 60)
)
insert into public.recipe_items (menu_item_id, ingredient_id, quantity_used)
select m.id, i.id, mp.qty
from mappings mp
join public.menu_items m on m.name = mp.dish and m.archived = false
-- Amounts above are in g/ml, so leave ingredients since switched to Kg/L alone.
join public.ingredients i on i.name = mp.ing and i.unit in ('g', 'ml')
on conflict (menu_item_id, ingredient_id) do update set quantity_used = excluded.quantity_used;

-- 6. 7 days of labelled sample stock usage (is_sample = true)
-- Only inserts if no sample movements exist yet so re-running stays idempotent.
do $$
begin
  if not exists (select 1 from public.stock_movements where is_sample = true) then
    insert into public.stock_movements (ingredient_id, kot_id, change, created_at, is_sample)
    select
      i.id,
      null,
      -v.daily_use,
      (now() - make_interval(days => d.day_offset))::timestamptz,
      true
    from generate_series(1, 7) as d(day_offset)
    cross join (values
      ('Paneer', 320),
      ('Tomato Puree', 650),
      ('Butter', 260),
      ('Cream', 220),
      ('Sweet Corn', 240),
      ('Mixed Vegetables', 520),
      ('Black Lentils', 300),
      ('Chickpeas', 280),
      ('Flour', 720),
      ('Basmati Rice', 600),
      ('Garlic', 110),
      ('Mushrooms', 190),
      ('Mango Pulp', 250),
      ('Yogurt', 350),
      ('Milk Powder', 150)
    ) as v(ing_name, daily_use)
    join public.ingredients i on i.name = v.ing_name;
  end if;
end $$;
