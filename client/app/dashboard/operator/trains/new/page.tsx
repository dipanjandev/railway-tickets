import { AddTrainForm } from "@/components/operator/AddTrainForm"
import { requireDashboardRole } from "@/lib/dashboard-auth"

// অপারেটরের জন্য নতুন ট্রেন তৈরি করার ড্যাশবোর্ড পেজ (/dashboard/operator/trains/new)
export default async function OperatorNewTrainPage() {
  const user = await requireDashboardRole("operator")
  return <AddTrainForm portalRole="operator" currentUserId={user.id} />
}
