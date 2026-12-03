import type { UserRole } from "@/lib/permissions"
import {
  CalendarClock,
  ClipboardList,
  CreditCard,
  Headset,
  LayoutDashboard,
  MapPin,
  QrCode,
  Search,
  ShieldCheck,
  Ticket,
  TrainFront,
  User,
  UserCog,
} from "lucide-react"
import type { ComponentType } from "react"

export interface DashboardNavItem {
  label: string
  href: string
  tooltip: string
  icon: ComponentType<{ className?: string }>
}

export interface RoleDisplayMeta {
  role: UserRole | "guest"
  label: string
  portalLabel: string
  badgeClass: string
}

export interface PortalNavContext {
  portalLabel: string
  items: readonly DashboardNavItem[]
}

// user রোল লগইন করলে সাইডবারে যে মেনুগুলো দেখাবে (/dashboard/user/*)
export const USER_ROLE_NAV: readonly DashboardNavItem[] = [
  {
    label: "Overview",
    href: "/dashboard/user",
    tooltip: "Passenger Overview",
    icon: LayoutDashboard,
  },
  {
    label: "My E-Tickets",
    href: "/dashboard/user/tickets",
    tooltip: "PNR & QR Boarding Passes",
    icon: Ticket,
  },
  {
    label: "My Payments",
    href: "/dashboard/user/payments",
    tooltip: "SSLCommerz Payment History",
    icon: CreditCard,
  },
  {
    label: "Search Trains",
    href: "/search",
    tooltip: "Find Trains & Seats",
    icon: Search,
  },
]

// operator রোল লগইন করলে সাইডবারে যে মেনুগুলো দেখাবে (/dashboard/operator/*)
export const OPERATOR_ROLE_NAV: readonly DashboardNavItem[] = [
  {
    label: "Overview",
    href: "/dashboard/operator",
    tooltip: "Operator Overview",
    icon: LayoutDashboard,
  },
  {
    label: "Verify QR / PNR",
    href: "/dashboard/operator/verify",
    tooltip: "Verify Passenger E-Tickets",
    icon: QrCode,
  },
  {
    label: "Schedule Status",
    href: "/dashboard/operator/schedules",
    tooltip: "Update ACTIVE / DELAYED Status",
    icon: CalendarClock,
  },
  {
    label: "Seat Manifest",
    href: "/dashboard/operator/manifest",
    tooltip: "Passenger & Coach Manifest",
    icon: ClipboardList,
  },
]

// admin রোল লগইন করলে সাইডবারে যে মেনুগুলো দেখাবে (/dashboard/admin/*)
export const ADMIN_ROLE_NAV: readonly DashboardNavItem[] = [
  {
    label: "Overview",
    href: "/dashboard/admin",
    tooltip: "Admin Overview",
    icon: LayoutDashboard,
  },
  {
    label: "Stations",
    href: "/dashboard/admin/stations",
    tooltip: "Manage Stations",
    icon: MapPin,
  },
  {
    label: "Trains & Coaches",
    href: "/dashboard/admin/trains",
    tooltip: "Manage Trains, Coaches & Fares",
    icon: TrainFront,
  },
  {
    label: "Daily Schedules",
    href: "/dashboard/admin/schedules",
    tooltip: "Manage Daily Schedules",
    icon: CalendarClock,
  },
  {
    label: "User Roles",
    href: "/dashboard/admin/users",
    tooltip: "Promote User / Operator / Admin",
    icon: UserCog,
  },
  {
    label: "Payments Audit",
    href: "/dashboard/admin/payments",
    tooltip: "SSLCommerz Transaction Audit",
    icon: CreditCard,
  },
]

// লগইন না থাকলে প্রিভিউ মোডে সব পোর্টালের প্রবেশ লিংক দেখানো হবে (রাউট আনপ্রটেক্টেড থাকা অবস্থায়)
export const GUEST_PREVIEW_NAV: readonly DashboardNavItem[] = [
  {
    label: "Dashboard Hub",
    href: "/dashboard",
    tooltip: "All Role Portals",
    icon: LayoutDashboard,
  },
  {
    label: "User Portal",
    href: "/dashboard/user",
    tooltip: "Passenger Workspace",
    icon: User,
  },
  {
    label: "Operator Portal",
    href: "/dashboard/operator",
    tooltip: "Operator Workspace",
    icon: Headset,
  },
  {
    label: "Admin Portal",
    href: "/dashboard/admin",
    tooltip: "Admin Workspace",
    icon: ShieldCheck,
  },
]

// রোল অনুযায়ী মেনু আইটেম রিটার্ন করার রিইউজেবল ফাংশন
export function getNavItemsForRole(
  rawRole?: string | null
): readonly DashboardNavItem[] {
  if (rawRole === "admin") {
    return ADMIN_ROLE_NAV
  }
  if (rawRole === "operator") {
    return OPERATOR_ROLE_NAV
  }
  if (rawRole === "user") {
    return USER_ROLE_NAV
  }
  return GUEST_PREVIEW_NAV
}

// রোল অনুযায়ী ডিসপ্লে নাম ও ব্যাজ কালার রিটার্ন করার রিইউজেবল হেল্পার
export function getRoleDisplayMeta(rawRole?: string | null): RoleDisplayMeta {
  if (rawRole === "admin") {
    return {
      role: "admin",
      label: "Admin",
      portalLabel: "Admin Menu",
      badgeClass: "border-emerald-200 bg-emerald-800 text-white",
    }
  }
  if (rawRole === "operator") {
    return {
      role: "operator",
      label: "Operator",
      portalLabel: "Operator Menu",
      badgeClass: "border-amber-200 bg-amber-50 text-amber-900",
    }
  }
  if (rawRole === "user") {
    return {
      role: "user",
      label: "Passenger",
      portalLabel: "User Menu",
      badgeClass: "border-slate-200 bg-slate-100 text-slate-800",
    }
  }
  return {
    role: "guest",
    label: "Guest",
    portalLabel: "Role Portals",
    badgeClass: "border-slate-200 bg-slate-50 text-slate-600",
  }
}

const PORTAL_NAV_BY_PREFIX: ReadonlyArray<{
  prefix: string
  context: PortalNavContext
}> = [
  {
    prefix: "/dashboard/admin",
    context: { portalLabel: "Admin Menu", items: ADMIN_ROLE_NAV },
  },
  {
    prefix: "/dashboard/operator",
    context: { portalLabel: "Operator Menu", items: OPERATOR_ROLE_NAV },
  },
  {
    prefix: "/dashboard/user",
    context: { portalLabel: "User Menu", items: USER_ROLE_NAV },
  },
]

// বর্তমান রুট পাথ (/dashboard/admin, /dashboard/operator, /dashboard/user) অনুযায়ী সেই পোর্টালের সাইডবার মেনু রিটার্ন করে
export function getNavContextForPathname(pathname: string): PortalNavContext {
  const matched = PORTAL_NAV_BY_PREFIX.find(
    ({ prefix }) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  )
  return (
    matched?.context ?? {
      portalLabel: "Role Portals",
      items: GUEST_PREVIEW_NAV,
    }
  )
}
