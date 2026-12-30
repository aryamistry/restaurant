import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { INVALID_UNIT_MESSAGE, isIngredientUnit } from "@/lib/units";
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

  // Fields left out of the request stay null and are not changed.
  const updates: {
    p_name: string | null;
    p_unit: string | null;
    p_quantity: number | null;
    p_low_limit: number | null;
  } = { p_name: null, p_unit: null, p_quantity: null, p_low_limit: null };

  if (typeof body.name === "string") {
    const name = body.name.trim();
    if (!name || name.length > 80) {
      return NextResponse.json(
        { error: "Ingredient name must be 1 to 80 characters." },
        { status: 400 },
      );
    }
    updates.p_name = name;
  }
  if (body.unit !== undefined) {
    if (!isIngredientUnit(body.unit)) {
      return NextResponse.json({ error: INVALID_UNIT_MESSAGE }, { status: 400 });
    }
    updates.p_unit = body.unit;
  }
  if (body.lowLimit !== undefined) {
    const lowLimit = Number(body.lowLimit);
    if (!Number.isFinite(lowLimit) || lowLimit < 0) {
      return NextResponse.json({ error: "Low limit must be 0 or greater." }, { status: 400 });
    }
    updates.p_low_limit = lowLimit;
  }
  if (body.quantity !== undefined) {
    const qty = Number(body.quantity);
    if (!Number.isFinite(qty)) {
      return NextResponse.json({ error: "Invalid quantity." }, { status: 400 });
    }
    updates.p_quantity = qty;
  }

  // One transaction: converts recipes and stock history when the unit changes,
  // and logs a manual stock movement when the quantity changes.
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("admin_update_ingredient", {
    p_ingredient_id: ingredientId,
    ...updates,
  });

  if (error) {
    const msg = error.message || "";
    if (error.code === "23505") {
      return NextResponse.json(
        { error: "An ingredient with that name already exists." },
        { status: 409 },
      );
    }
    if (error.code === "22003") {
      return NextResponse.json({ error: "That amount is too large." }, { status: 400 });
    }
    if (msg.includes("FORBIDDEN")) {
      return NextResponse.json({ error: "Admin access required." }, { status: 403 });
    }
    if (msg.includes("INGREDIENT_NOT_FOUND")) {
      return NextResponse.json({ error: "Ingredient not found." }, { status: 404 });
    }
    if (msg.includes("INVALID_UNIT")) {
      return NextResponse.json({ error: INVALID_UNIT_MESSAGE }, { status: 400 });
    }
    if (msg.includes("UNIT_KIND_CHANGE_BLOCKED")) {
      return NextResponse.json(
        {
          error:
            "This ingredient is used in recipes or stock history, so it cannot switch between weight and volume.",
        },
        { status: 409 },
      );
    }
    if (msg.includes("UNIT_ROUNDING_LOSS")) {
      return NextResponse.json(
        {
          error:
            "The unit was not changed: a stock, recipe or history amount is too precise to convert exactly to 3 decimals.",
        },
        { status: 409 },
      );
    }
    console.error("admin_update_ingredient error:", error);
    return NextResponse.json({ error: "Could not update ingredient." }, { status: 500 });
  }

  return NextResponse.json({
    ingredient: {
      ...data,
      quantity: Number(data.quantity),
      low_limit: Number(data.low_limit),
    },
  });
}
