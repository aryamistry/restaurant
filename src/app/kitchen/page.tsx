import { redirect } from "next/navigation";
import { getStaffSession } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { KitchenKotItem, KitchenKotView } from "@/app/api/kitchen/kots/route";
import type { KotStatus } from "@/types/database";
import { KitchenBoard } from "@/components/kitchen/KitchenBoard";

export const dynamic = "force-dynamic";

export default async function KitchenPage() {
  const session = await getStaffSession();
  if (!session) {
    redirect("/login?next=/kitchen");
  }

  const supabase = await createSupabaseServerClient();
  const { data: kots } = await supabase
    .from("kots")
    .select(
      "id, order_id, kot_no, status, created_at, accepted_at, orders!inner(table_id, dining_tables!inner(number))",
    )
    .in("status", ["new", "accepted", "preparing", "ready"])
    .order("created_at", { ascending: true });

  const kotIds = (kots ?? []).map((k) => k.id);
  const itemsByKot = new Map<string, KitchenKotItem[]>();

  if (kotIds.length > 0) {
    const { data: items } = await supabase
      .from("order_items")
      .select("id, kot_id, name, quantity, note")
      .in("kot_id", kotIds)
      .order("id", { ascending: true });

    for (const row of items ?? []) {
      const list = itemsByKot.get(row.kot_id) ?? [];
      list.push({ id: row.id, name: row.name, quantity: row.quantity, note: row.note });
      itemsByKot.set(row.kot_id, list);
    }
  }

  const initialKots: KitchenKotView[] = (kots ?? []).map((k) => {
    const rawOrder = Array.isArray(k.orders) ? k.orders[0] : k.orders;
    const rawTable = rawOrder
      ? Array.isArray(rawOrder.dining_tables)
        ? rawOrder.dining_tables[0]
        : rawOrder.dining_tables
      : null;
    return {
      id: k.id,
      orderId: k.order_id,
      kotNo: k.kot_no,
      status: k.status as KotStatus,
      tableNumber: rawTable?.number ?? 0,
      createdAt: k.created_at,
      acceptedAt: k.accepted_at,
      items: itemsByKot.get(k.id) ?? [],
    };
  });

  return (
    <KitchenBoard
      initialKots={initialKots}
      staffName={session.name}
      staffRole={session.role}
    />
  );
}
