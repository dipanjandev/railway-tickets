import { TrainListOverview } from "@/components/operator/TrainListOverview"
import { requireDashboardRole } from "@/lib/dashboard-auth"

// অপারেটরের জন্য ট্রেন তালিকা ও ব্যবস্থাপনা ড্যাশবোর্ড পেজ (/dashboard/operator/trains)
export default async function OperatorTrainsPage() {
  await requireDashboardRole("operator")
  return <TrainListOverview portalRole="operator" />
}
