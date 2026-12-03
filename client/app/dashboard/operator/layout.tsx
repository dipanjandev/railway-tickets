import { requireDashboardRole } from "@/lib/dashboard-auth"
import type { ReactNode } from "react"

interface RoleLayoutProps {
  children: ReactNode
}

// /dashboard/operator এবং এর সব সাব-রুট শুধুমাত্র "operator" রোলের জন্য সংরক্ষিত
export default async function OperatorPortalLayout({
  children,
}: Readonly<RoleLayoutProps>) {
  await requireDashboardRole("operator")
  return <>{children}</>
}
