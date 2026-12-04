import { AddTrainForm } from "@/components/operator/AddTrainForm"
import { requireDashboardRole } from "@/lib/dashboard-auth"

// অপারেটরের জন্য ট্রেন যোগ করার ড্যাশবোর্ড পেজ (/dashboard/operator/trains)
export default async function OperatorTrainsPage() {
  const user = await requireDashboardRole("operator")
  return <AddTrainForm portalRole="operator" currentUserId={user.id} />
}
