import { redirect } from "next/navigation";
import { getStaffSession } from "@/lib/auth";
import { PendingConfirmationsClient } from "@/components/admin/PendingConfirmationsClient";

export const dynamic = "force-dynamic";

export default async function AdminConfirmationsPage() {
  const session = await getStaffSession();
  if (!session) {
    redirect("/login?next=/admin/confirmations");
  }
  if (session.role !== "admin") {
    redirect("/kitchen");
  }

  return <PendingConfirmationsClient staffName={session.name} />;
}
