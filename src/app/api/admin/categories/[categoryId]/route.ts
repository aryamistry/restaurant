import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ categoryId: string }> },
) {
  const auth = await requireAdminSession();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { categoryId } = await context.params;
  if (!isUuid(categoryId)) {
    return NextResponse.json({ error: "Invalid category ID." }, { status: 400 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const updates: Record<string, unknown> = {};
  if (typeof body.name === "string") {
    const name = body.name.trim();
    if (!name || name.length > 60) {
      return NextResponse.json(
        { error: "Category name must be 1 to 60 characters." },
        { status: 400 },
      );
    }
    updates.name = name;
  }
  if (typeof body.sortOrder === "number" && Number.isInteger(body.sortOrder)) {
    updates.sort_order = body.sortOrder;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No valid fields to update." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("categories")
    .update(updates)
    .eq("id", categoryId)
    .select("*")
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json({ error: "Category name already exists." }, { status: 409 });
    }
    return NextResponse.json({ error: "Could not update category." }, { status: 500 });
  }

  return NextResponse.json({ category: data });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ categoryId: string }> },
) {
  const auth = await requireAdminSession();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { categoryId } = await context.params;
  if (!isUuid(categoryId)) {
    return NextResponse.json({ error: "Invalid category ID." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { count } = await supabase
    .from("menu_items")
    .select("id", { count: "exact", head: true })
    .eq("category_id", categoryId);

  if ((count ?? 0) > 0) {
    return NextResponse.json(
      { error: "Cannot delete a category that still has menu items." },
      { status: 409 },
    );
  }

  const { error } = await supabase.from("categories").delete().eq("id", categoryId);
  if (error) {
    return NextResponse.json({ error: "Could not delete category." }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
