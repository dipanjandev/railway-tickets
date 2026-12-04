import { AddTrainForm } from "@/components/operator/AddTrainForm"
import { requireDashboardRole } from "@/lib/dashboard-auth"

// অ্যাডমিনের জন্য নতুন ট্রেন তৈরি করার ড্যাশবোর্ড পেজ (/dashboard/admin/trains/new)
export default async function AdminNewTrainPage() {
  const user = await requireDashboardRole("admin")
  return <AddTrainForm portalRole="admin" currentUserId={user.id} />
}
