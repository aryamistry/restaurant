import { StaffClient } from "@/components/admin/StaffClient";
import { requirePageRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminStaffPage() {
  await requirePageRole("/admin/staff", "admin");
  return <StaffClient />;
}
