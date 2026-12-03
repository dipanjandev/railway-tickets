"use client"

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import type { DashboardNavItem } from "@/lib/dashboard-nav"
import Link from "next/link"

interface SidebarNavGroupProps {
  label: string
  items: readonly DashboardNavItem[]
  pathname: string
}

function isLinkActive(pathname: string, href: string): boolean {
  // রোল ওভারভিউ ও হোম রুটগুলো exact match করবে, যেন সব সাব-রুটে হাইলাইট না হয়ে যায়
  if (
    href === "/" ||
    href === "/dashboard" ||
    href === "/dashboard/user" ||
    href === "/dashboard/operator" ||
    href === "/dashboard/admin"
  ) {
    return pathname === href
  }
  return pathname === href || pathname.startsWith(`${href}/`)
}

// যেকোনো মেনু গ্রুপ রেন্ডার করার জন্য রিইউজেবল সাইডবার গ্রুপ কম্পোনেন্ট
export function SidebarNavGroup({
  label,
  items,
  pathname,
}: SidebarNavGroupProps) {
  return (
    <SidebarGroup>
      <SidebarGroupLabel className="text-slate-500">{label}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => {
            const active = isLinkActive(pathname, item.href)
            const Icon = item.icon

            return (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton
                  isActive={active}
                  tooltip={item.tooltip}
                  render={<Link href={item.href} />}
                  className={
                    active
                      ? "bg-emerald-800 font-semibold text-white hover:bg-emerald-700 hover:text-white data-active:bg-emerald-800 data-active:text-white"
                      : "text-slate-700 hover:bg-emerald-50 hover:text-emerald-900"
                  }
                >
                  <Icon aria-hidden="true" />
                  <span>{item.label}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}
