"use client"

import { SidebarNavGroup } from "@/components/dashboard/SidebarNavGroup"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
} from "@/components/ui/sidebar"
import { useSession } from "@/lib/auth-client"
import {
  type DashboardNavItem,
  getNavContextForPathname,
  getRoleDisplayMeta,
} from "@/lib/dashboard-nav"
import { ArrowLeft, LayoutDashboard, TrainFront } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"

const WORKSPACE_OVERVIEW_ITEMS: readonly DashboardNavItem[] = [
  {
    label: "Dashboard Hub",
    href: "/dashboard",
    tooltip: "All Role Workspaces",
    icon: LayoutDashboard,
  },
]

const BACK_TO_SITE_ITEMS: readonly DashboardNavItem[] = [
  {
    label: "Back to Website",
    href: "/",
    tooltip: "Return to RailSheba home",
    icon: ArrowLeft,
  },
]

export function AppSidebar() {
  const pathname = usePathname() ?? "/dashboard"
  const { data: session } = useSession()
  const currentUser = session?.user ?? null
  const roleMeta = getRoleDisplayMeta(currentUser?.role)

  const initial =
    currentUser?.name?.trim().charAt(0).toUpperCase() ||
    currentUser?.email?.trim().charAt(0).toUpperCase() ||
    "G"

  const portalNav = getNavContextForPathname(pathname)
  const isHubRoute = pathname === "/dashboard"
  const secondaryItems = isHubRoute
    ? BACK_TO_SITE_ITEMS
    : [...WORKSPACE_OVERVIEW_ITEMS, ...BACK_TO_SITE_ITEMS]

  return (
    <Sidebar collapsible="icon" className="border-r border-slate-200 bg-white">
      {/* সাইডবার হেডার: RailSheba ব্র্যান্ড লোগো */}
      <SidebarHeader className="border-b border-slate-100 py-3">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              tooltip="RailSheba Workspace"
              render={<Link href="/dashboard" />}
              className="hover:bg-emerald-50"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-800 text-white shadow-xs">
                <TrainFront aria-hidden="true" className="size-4" />
              </span>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-bold text-slate-900">
                  RailSheba
                </span>
                <span className="truncate text-[11px] font-medium text-emerald-700">
                  Control Workspace
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {/* বর্তমান পাথ অনুযায়ী শুধুমাত্র সেই পোর্টালের মেনুই দেখানো হচ্ছে (/dashboard/admin -> Admin, /dashboard/operator -> Operator, /dashboard/user -> User) */}
        {/* TODO: পরবর্তীতে রোল-ভিত্তিক রেস্ট্রিকশন চালু করলে রাউট প্রটেকশন ও getNavItemsForRole(currentUser?.role) যুক্ত করা হবে */}
        <SidebarNavGroup
          label={portalNav.portalLabel}
          items={portalNav.items}
          pathname={pathname}
        />

        <SidebarSeparator />

        <SidebarNavGroup
          label="Navigation"
          items={secondaryItems}
          pathname={pathname}
        />
      </SidebarContent>

      {/* সাইডবার ফুটার: বর্তমান লগইন করা ইউজারের নাম ও রোল */}
      <SidebarFooter className="border-t border-slate-100 py-3">
        <SidebarMenu>
          <SidebarMenuItem>
            <div className="flex items-center gap-2.5 px-2 py-1 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
              <Avatar size="default">
                <AvatarImage
                  src={currentUser?.image ?? undefined}
                  alt={currentUser?.name ?? "Guest"}
                />
                <AvatarFallback className="bg-emerald-800 text-xs font-bold text-white">
                  {initial}
                </AvatarFallback>
              </Avatar>
              <div className="grid min-w-0 flex-1 text-left leading-tight group-data-[collapsible=icon]:hidden">
                <span className="truncate text-sm font-semibold text-slate-900">
                  {currentUser?.name ?? "Guest Preview"}
                </span>
                <span className="mt-0.5 flex items-center gap-1.5">
                  <Badge
                    variant="outline"
                    className={
                      "h-4 px-1.5 text-[10px] font-semibold uppercase " +
                      roleMeta.badgeClass
                    }
                  >
                    {roleMeta.role}
                  </Badge>
                </span>
              </div>
            </div>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  )
}
