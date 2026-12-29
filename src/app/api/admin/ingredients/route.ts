import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminSession();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("ingredients")
    .select("*")
    .order("name", { ascending: true });

  if (error) {
    return NextResponse.json({ error: "Failed to load ingredients." }, { status: 500 });
  }

  const ingredients = (data ?? []).map((i) => ({
    ...i,
    quantity: Number(i.quantity),
    low_limit: Number(i.low_limit),
  }));

  return NextResponse.json({ ingredients }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminSession();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const unit = typeof body.unit === "string" ? body.unit.trim() : "";
  const quantity = Number(body.quantity);
  const lowLimit = Number(body.lowLimit);

  if (!name || name.length > 80) {
    return NextResponse.json(
      { error: "Ingredient name must be 1 to 80 characters." },
      { status: 400 },
    );
  }
  if (!unit || unit.length > 20) {
    return NextResponse.json({ error: "Unit is required (e.g. g, ml, pcs)." }, { status: 400 });
  }
  if (!Number.isFinite(quantity)) {
    return NextResponse.json({ error: "Invalid quantity." }, { status: 400 });
  }
  if (!Number.isFinite(lowLimit) || lowLimit < 0) {
    return NextResponse.json({ error: "Low limit must be 0 or greater." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("ingredients")
    .insert({ name, unit, quantity, low_limit: lowLimit })
    .select("*")
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json({ error: "Ingredient already exists." }, { status: 409 });
    }
    return NextResponse.json({ error: "Could not create ingredient." }, { status: 500 });
  }

  if (quantity !== 0) {
    await supabase.from("stock_movements").insert({
      ingredient_id: data.id,
      kot_id: null,
      change: quantity,
      is_sample: false,
    });
  }

  return NextResponse.json(
    {
      ingredient: {
        ...data,
        quantity: Number(data.quantity),
        low_limit: Number(data.low_limit),
      },
    },
    { status: 201 },
  );
}
