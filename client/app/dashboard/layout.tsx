import { AppSidebar } from "@/components/dashboard/AppSidebar"
import { Separator } from "@/components/ui/separator"
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"
import { requireDashboardUser } from "@/lib/dashboard-auth"
import { getRoleDisplayMeta } from "@/lib/dashboard-nav"
import Link from "next/link"
import type { ReactNode } from "react"

interface DashboardLayoutProps {
  children: ReactNode
}

// সার্ভার-সাইড সেশন যাচাইসহ shadcn/ui SidebarProvider ও SidebarInset ড্যাশবোর্ড লেআউট
export default async function DashboardLayout({
  children,
}: Readonly<DashboardLayoutProps>) {
  // লগইন করা না থাকলে এখান থেকেই /login-এ পাঠিয়ে দেওয়া হবে
  const currentUser = await requireDashboardUser()
  const roleMeta = getRoleDisplayMeta(currentUser.role)

  return (
    <TooltipProvider>
      <SidebarProvider>
        <AppSidebar initialUser={currentUser} />
        <SidebarInset className="bg-slate-50">
          {/* ড্যাশবোর্ডের টপ বার: সাইডবার টগল বাটন, পোর্টালের নাম ও হোমপেজ লিংক */}
          <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur-md sm:px-6">
            <div className="flex items-center gap-2.5">
              <SidebarTrigger className="text-slate-700 hover:bg-emerald-50 hover:text-emerald-900" />
              <Separator orientation="vertical" className="h-4 bg-slate-200" />
              <span className="text-sm font-semibold text-slate-800">
                RailSheba {roleMeta.label} Dashboard
              </span>
            </div>

            <Link
              href="/"
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-800"
            >
              View Public Site
            </Link>
          </header>

          {/* ড্যাশবোর্ডের মূল কনটেন্ট এরিয়া */}
          <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">
            {children}
          </main>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  )
}
