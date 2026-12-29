import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminSession();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const supabase = await createSupabaseServerClient();
  const [catRes, itemRes] = await Promise.all([
    supabase
      .from("categories")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
    supabase
      .from("menu_items")
      .select("*")
      .eq("archived", false)
      .order("name", { ascending: true }),
  ]);

  if (catRes.error || itemRes.error) {
    return NextResponse.json({ error: "Failed to load menu." }, { status: 500 });
  }

  return NextResponse.json(
    { categories: catRes.data ?? [], items: itemRes.data ?? [] },
    { headers: { "Cache-Control": "no-store" } },
  );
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

  const categoryId = body.categoryId;
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const imageUrlRaw = typeof body.imageUrl === "string" ? body.imageUrl.trim() : "";
  const pricePaise = body.pricePaise;
  const available = typeof body.available === "boolean" ? body.available : true;

  if (!isUuid(categoryId)) {
    return NextResponse.json({ error: "Please select a valid category." }, { status: 400 });
  }
  if (!name || name.length > 100) {
    return NextResponse.json(
      { error: "Dish name must be 1 to 100 characters." },
      { status: 400 },
    );
  }
  if (description.length > 400) {
    return NextResponse.json(
      { error: "Description cannot exceed 400 characters." },
      { status: 400 },
    );
  }
  if (
    typeof pricePaise !== "number" ||
    !Number.isInteger(pricePaise) ||
    pricePaise < 0 ||
    pricePaise > 10_000_000
  ) {
    return NextResponse.json({ error: "Invalid price." }, { status: 400 });
  }

  if (
    imageUrlRaw &&
    !imageUrlRaw.startsWith("https://") &&
    !imageUrlRaw.startsWith("http://") &&
    !imageUrlRaw.startsWith("/")
  ) {
    return NextResponse.json(
      { error: "Image URL must start with https://, http://, or /." },
      { status: 400 },
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("menu_items")
    .insert({
      category_id: categoryId,
      name,
      description,
      image_url: imageUrlRaw || null,
      price_paise: pricePaise,
      available,
      archived: false,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: "Could not create menu item." }, { status: 500 });
  }

  return NextResponse.json({ item: data }, { status: 201 });
}
