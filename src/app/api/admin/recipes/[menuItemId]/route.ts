import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ menuItemId: string }> },
) {
  const auth = await requireAdminSession();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { menuItemId } = await context.params;
  if (!isUuid(menuItemId)) {
    return NextResponse.json({ error: "Invalid menu item ID." }, { status: 400 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  if (!Array.isArray(body.items)) {
    return NextResponse.json({ error: "Items must be an array." }, { status: 400 });
  }

  const seen = new Set<string>();
  const rows: { menu_item_id: string; ingredient_id: string; quantity_used: number }[] = [];

  for (const raw of body.items) {
    if (!raw || typeof raw !== "object") {
      return NextResponse.json({ error: "Invalid recipe entry." }, { status: 400 });
    }
    const r = raw as Record<string, unknown>;
    if (!isUuid(r.ingredientId)) {
      return NextResponse.json({ error: "Invalid ingredient ID." }, { status: 400 });
    }
    const qty = Number(r.quantityUsed);
    if (!Number.isFinite(qty) || qty <= 0) {
      return NextResponse.json(
        { error: "Quantity used must be greater than 0." },
        { status: 400 },
      );
    }
    if (seen.has(r.ingredientId)) {
      return NextResponse.json(
        { error: "Duplicate ingredient in recipe." },
        { status: 400 },
      );
    }
    seen.add(r.ingredientId);
    rows.push({
      menu_item_id: menuItemId,
      ingredient_id: r.ingredientId,
      quantity_used: qty,
    });
  }

  const supabase = await createSupabaseServerClient();
  const { error: delErr } = await supabase
    .from("recipe_items")
    .delete()
    .eq("menu_item_id", menuItemId);

  if (delErr) {
    return NextResponse.json({ error: "Could not clear old recipe." }, { status: 500 });
  }

  if (rows.length > 0) {
    const { error: insErr } = await supabase.from("recipe_items").insert(rows);
    if (insErr) {
      return NextResponse.json({ error: "Could not save recipe items." }, { status: 500 });
    }
  }

  return NextResponse.json({ ok: true, count: rows.length });
}
