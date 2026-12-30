import { redirect } from "next/navigation";
import { requirePageRole } from "@/lib/auth";

export default async function AdminConfirmationsRedirect() {
  await requirePageRole("/admin/confirmations", "admin", "waiter");
  redirect("/admin/tables");
}
