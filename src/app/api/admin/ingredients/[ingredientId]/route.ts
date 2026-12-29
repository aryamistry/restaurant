import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ ingredientId: string }> },
) {
  const auth = await requireAdminSession();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { ingredientId } = await context.params;
  if (!isUuid(ingredientId)) {
    return NextResponse.json({ error: "Invalid ingredient ID." }, { status: 400 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { data: existing, error: findErr } = await supabase
    .from("ingredients")
    .select("*")
    .eq("id", ingredientId)
    .maybeSingle();

  if (findErr || !existing) {
    return NextResponse.json({ error: "Ingredient not found." }, { status: 404 });
  }

  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  let delta = 0;

  if (typeof body.name === "string") {
    const name = body.name.trim();
    if (!name || name.length > 80) {
      return NextResponse.json(
        { error: "Ingredient name must be 1 to 80 characters." },
        { status: 400 },
      );
    }
    updates.name = name;
  }
  if (typeof body.unit === "string") {
    const unit = body.unit.trim();
    if (!unit || unit.length > 20) {
      return NextResponse.json({ error: "Unit is required." }, { status: 400 });
    }
    updates.unit = unit;
  }
  if (body.lowLimit !== undefined) {
    const lowLimit = Number(body.lowLimit);
    if (!Number.isFinite(lowLimit) || lowLimit < 0) {
      return NextResponse.json({ error: "Low limit must be 0 or greater." }, { status: 400 });
    }
    updates.low_limit = lowLimit;
  }
  if (body.quantity !== undefined) {
    const qty = Number(body.quantity);
    if (!Number.isFinite(qty)) {
      return NextResponse.json({ error: "Invalid quantity." }, { status: 400 });
    }
    delta = Number((qty - Number(existing.quantity)).toFixed(3));
    updates.quantity = qty;
  }

  const { data, error } = await supabase
    .from("ingredients")
    .update(updates)
    .eq("id", ingredientId)
    .select("*")
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { error: "An ingredient with that name already exists." },
        { status: 409 },
      );
    }
    return NextResponse.json({ error: "Could not update ingredient." }, { status: 500 });
  }

  if (delta !== 0) {
    await supabase.from("stock_movements").insert({
      ingredient_id: ingredientId,
      kot_id: null,
      change: delta,
      is_sample: false,
    });
  }

  return NextResponse.json({
    ingredient: {
      ...data,
      quantity: Number(data.quantity),
      low_limit: Number(data.low_limit),
    },
  });
}
