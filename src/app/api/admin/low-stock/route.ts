import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export interface LowStockItem {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  low_limit: number;
}

export async function GET() {
  try {
    const auth = await requireAdminSession();
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("ingredients")
      .select("id, name, quantity, unit, low_limit")
      .order("name", { ascending: true });

    if (error) {
      console.error("GET /api/admin/low-stock error:", error);
      return NextResponse.json({ error: "Failed to check stock." }, { status: 500 });
    }

    const lowStock: LowStockItem[] = (data ?? [])
      .map((i) => ({
        id: i.id,
        name: i.name,
        quantity: Number(i.quantity),
        unit: i.unit,
        low_limit: Number(i.low_limit),
      }))
      .filter((i) => i.quantity <= i.low_limit);

    return NextResponse.json({ lowStock }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("GET /api/admin/low-stock error:", err);
    return NextResponse.json({ error: "Failed to check stock." }, { status: 500 });
  }
}
