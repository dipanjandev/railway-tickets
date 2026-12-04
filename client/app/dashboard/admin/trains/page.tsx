import { TrainListOverview } from "@/components/operator/TrainListOverview"
import { requireDashboardRole } from "@/lib/dashboard-auth"

// অ্যাডমিনের জন্য ট্রেন তালিকা ও ব্যবস্থাপনা ড্যাশবোর্ড পেজ (/dashboard/admin/trains)
export default async function AdminTrainsPage() {
  await requireDashboardRole("admin")
  return <TrainListOverview portalRole="admin" />
}
