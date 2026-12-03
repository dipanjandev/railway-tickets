import { requireDashboardUser } from "@/lib/dashboard-auth"
import { getDashboardHomeForRole } from "@/lib/dashboard-nav"
import { redirect } from "next/navigation"

// /dashboard হিট করলে লগইন করা ইউজারকে তার নিজস্ব রোল অনুযায়ী পোর্টালে (/dashboard/admin, /operator, /user) পাঠানো হবে
export default async function DashboardOverviewPage() {
  const user = await requireDashboardUser()
  redirect(getDashboardHomeForRole(user.role))
}
