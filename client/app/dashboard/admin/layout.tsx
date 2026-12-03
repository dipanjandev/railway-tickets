import { requireDashboardRole } from "@/lib/dashboard-auth"
import type { ReactNode } from "react"

interface RoleLayoutProps {
  children: ReactNode
}

// /dashboard/admin এবং এর সব সাব-রুট শুধুমাত্র "admin" রোলের জন্য সংরক্ষিত
export default async function AdminPortalLayout({
  children,
}: Readonly<RoleLayoutProps>) {
  await requireDashboardRole("admin")
  return <>{children}</>
}
