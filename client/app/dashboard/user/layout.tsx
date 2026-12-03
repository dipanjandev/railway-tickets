import { requireDashboardRole } from "@/lib/dashboard-auth"
import type { ReactNode } from "react"

interface RoleLayoutProps {
  children: ReactNode
}

// /dashboard/user এবং এর সব সাব-রুট শুধুমাত্র "user" (Passenger) রোলের জন্য সংরক্ষিত
export default async function UserPortalLayout({
  children,
}: Readonly<RoleLayoutProps>) {
  await requireDashboardRole("user")
  return <>{children}</>
}
