import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminSession();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const supabase = await createSupabaseServerClient();
  const [itemsRes, ingRes, recipeRes] = await Promise.all([
    supabase
      .from("menu_items")
      .select("id, name, category_id")
      .eq("archived", false)
      .order("name", { ascending: true }),
    supabase.from("ingredients").select("*").order("name", { ascending: true }),
    supabase.from("recipe_items").select("*"),
  ]);

  if (itemsRes.error || ingRes.error || recipeRes.error) {
    return NextResponse.json({ error: "Failed to load recipes." }, { status: 500 });
  }

  return NextResponse.json(
    {
      menuItems: itemsRes.data ?? [],
      ingredients: (ingRes.data ?? []).map((i) => ({
        ...i,
        quantity: Number(i.quantity),
        low_limit: Number(i.low_limit),
      })),
      recipeItems: (recipeRes.data ?? []).map((r) => ({
        menu_item_id: r.menu_item_id,
        ingredient_id: r.ingredient_id,
        quantity_used: Number(r.quantity_used),
      })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
