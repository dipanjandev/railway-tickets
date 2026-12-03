import { auth } from "@/lib/auth"
import {
  getDashboardHomeForRole,
  normalizeUserRole,
} from "@/lib/dashboard-nav"
import type { UserRole } from "@/lib/permissions"
import { headers } from "next/headers"
import { redirect } from "next/navigation"

export interface DashboardSessionUser {
  id: string
  name: string
  email: string
  image: string | null
  role: UserRole
}

// সার্ভার কম্পোনেন্ট ও লেআউটে Better Auth সেশন থেকে বর্তমান ইউজার পড়ার রিইউজেবল হেল্পার
export async function getServerDashboardUser(): Promise<DashboardSessionUser | null> {
  const session = await auth.api.getSession({
    headers: await headers(),
  })

  if (!session?.user) {
    return null
  }

  return {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    image: session.user.image ?? null,
    role: normalizeUserRole(session.user.role),
  }
}

// লগইন ছাড়া ড্যাশবোর্ডে প্রবেশ করলে /login পেজে পাঠিয়ে দেওয়ার গার্ড
export async function requireDashboardUser(): Promise<DashboardSessionUser> {
  const user = await getServerDashboardUser()
  if (!user) {
    redirect("/login")
  }
  return user
}

// নির্দিষ্ট রোলের বাইরে অন্য কেউ সেই পোর্টাল বা সাব-রুটে ঢুকতে চাইলে তার নিজস্ব পোর্টালে রিডাইরেক্ট করা হয়
export async function requireDashboardRole(
  allowedRole: UserRole
): Promise<DashboardSessionUser> {
  const user = await requireDashboardUser()
  if (user.role !== allowedRole) {
    redirect(getDashboardHomeForRole(user.role))
  }
  return user
}
