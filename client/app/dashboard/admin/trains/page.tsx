import { AddTrainForm } from "@/components/operator/AddTrainForm"
import { requireDashboardRole } from "@/lib/dashboard-auth"

// অ্যাডমিনের জন্য ট্রেন যোগ ও পরিচালনার ড্যাশবোর্ড পেজ (/dashboard/admin/trains)
export default async function AdminTrainsPage() {
  const user = await requireDashboardRole("admin")
  return <AddTrainForm portalRole="admin" currentUserId={user.id} />
}
