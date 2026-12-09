import { AdminOverviewClient } from "@/components/admin/AdminOverviewClient"
import { requireDashboardRole } from "@/lib/dashboard-auth"

// অ্যাডমিন (admin) রোলের ড্যাশবোর্ড ওভারভিউ পৃষ্ঠা (/dashboard/admin)
export default async function AdminDashboardPage() {
  const currentUser = await requireDashboardRole("admin")
  return <AdminOverviewClient currentUserId={currentUser.id} />
}
