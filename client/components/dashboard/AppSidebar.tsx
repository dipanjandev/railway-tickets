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
import type { DashboardSessionUser } from "@/lib/dashboard-auth"
import {
  type DashboardNavItem,
  getDashboardHomeForRole,
  getNavItemsForRole,
  getRoleDisplayMeta,
  normalizeUserRole,
} from "@/lib/dashboard-nav"
import { ArrowLeft, TrainFront } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"

interface AppSidebarProps {
  initialUser: DashboardSessionUser
}

const BACK_TO_SITE_ITEMS: readonly DashboardNavItem[] = [
  {
    label: "Back to Website",
    href: "/",
    tooltip: "Return to RailSheba home",
    icon: ArrowLeft,
  },
]

export function AppSidebar({ initialUser }: AppSidebarProps) {
  const pathname = usePathname() ?? "/"
  const { data: session } = useSession()

  const activeName = session?.user?.name ?? initialUser.name
  const activeEmail = session?.user?.email ?? initialUser.email
  const activeImage = session?.user?.image ?? initialUser.image
  const activeRole = normalizeUserRole(
    session?.user?.role ?? initialUser.role
  )

  const roleMeta = getRoleDisplayMeta(activeRole)
  const roleNavItems = getNavItemsForRole(activeRole)
  const roleHomeHref = getDashboardHomeForRole(activeRole)

  const initial =
    activeName.trim().charAt(0).toUpperCase() ||
    activeEmail.trim().charAt(0).toUpperCase() ||
    "U"

  return (
    <Sidebar collapsible="icon" className="border-r border-slate-200 bg-white">
      {/* সাইডবার হেডার: RailSheba ব্র্যান্ড লোগো (ক্লিক করলে নিজস্ব পোর্টালের হোমে যাবে) */}
      <SidebarHeader className="border-b border-slate-100 py-3">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              tooltip={`${roleMeta.label} Portal`}
              render={<Link href={roleHomeHref} />}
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
                  {roleMeta.label} Workspace
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {/* লগইন করা ইউজারের সেট করা রোল অনুযায়ী শুধুমাত্র তার নিজের লিংকগুলোই দেখানো হচ্ছে */}
        <SidebarNavGroup
          label={roleMeta.portalLabel}
          items={roleNavItems}
          pathname={pathname}
        />

        <SidebarSeparator />

        <SidebarNavGroup
          label="Navigation"
          items={BACK_TO_SITE_ITEMS}
          pathname={pathname}
        />
      </SidebarContent>

      {/* সাইডবার ফুটার: বর্তমান লগইন করা ইউজারের নাম ও রোল */}
      <SidebarFooter className="border-t border-slate-100 py-3">
        <SidebarMenu>
          <SidebarMenuItem>
            <div className="flex items-center gap-2.5 px-2 py-1 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
              <Avatar size="default">
                <AvatarImage src={activeImage ?? undefined} alt={activeName} />
                <AvatarFallback className="bg-emerald-800 text-xs font-bold text-white">
                  {initial}
                </AvatarFallback>
              </Avatar>
              <div className="grid min-w-0 flex-1 text-left leading-tight group-data-[collapsible=icon]:hidden">
                <span className="truncate text-sm font-semibold text-slate-900">
                  {activeName}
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
