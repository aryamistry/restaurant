import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ itemId: string }> },
) {
  const auth = await requireAdminSession();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { itemId } = await context.params;
  if (!isUuid(itemId)) {
    return NextResponse.json({ error: "Invalid menu item ID." }, { status: 400 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };

  if (body.categoryId !== undefined) {
    if (!isUuid(body.categoryId)) {
      return NextResponse.json({ error: "Invalid category." }, { status: 400 });
    }
    updates.category_id = body.categoryId;
  }
  if (typeof body.name === "string") {
    const name = body.name.trim();
    if (!name || name.length > 100) {
      return NextResponse.json(
        { error: "Dish name must be 1 to 100 characters." },
        { status: 400 },
      );
    }
    updates.name = name;
  }
  if (typeof body.description === "string") {
    if (body.description.length > 400) {
      return NextResponse.json(
        { error: "Description cannot exceed 400 characters." },
        { status: 400 },
      );
    }
    updates.description = body.description.trim();
  }
  if (body.imageUrl !== undefined) {
    const raw = typeof body.imageUrl === "string" ? body.imageUrl.trim() : "";
    if (
      raw &&
      !raw.startsWith("https://") &&
      !raw.startsWith("http://") &&
      !raw.startsWith("/")
    ) {
      return NextResponse.json(
        { error: "Image URL must start with https://, http://, or /." },
        { status: 400 },
      );
    }
    updates.image_url = raw || null;
  }
  if (body.pricePaise !== undefined) {
    if (
      typeof body.pricePaise !== "number" ||
      !Number.isInteger(body.pricePaise) ||
      body.pricePaise < 0 ||
      body.pricePaise > 10_000_000
    ) {
      return NextResponse.json({ error: "Invalid price." }, { status: 400 });
    }
    updates.price_paise = body.pricePaise;
  }
  if (typeof body.available === "boolean") {
    updates.available = body.available;
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("menu_items")
    .update(updates)
    .eq("id", itemId)
    .eq("archived", false)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: "Could not update menu item." }, { status: 500 });
  }

  return NextResponse.json({ item: data });
}

// Soft-delete ONLY (archived = true) so old bills remain intact (PRD 5.3)
export async function DELETE(
  _req: Request,
  context: { params: Promise<{ itemId: string }> },
) {
  const auth = await requireAdminSession();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { itemId } = await context.params;
  if (!isUuid(itemId)) {
    return NextResponse.json({ error: "Invalid menu item ID." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("menu_items")
    .update({ archived: true, available: false, updated_at: new Date().toISOString() })
    .eq("id", itemId);

  if (error) {
    return NextResponse.json({ error: "Could not remove menu item." }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
