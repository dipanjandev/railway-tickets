import type { UserRole } from "@/lib/permissions"
import {
  CalendarClock,
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  MapPin,
  MessageSquare,
  QrCode,
  Search,
  Ticket,
  TrainFront,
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

// সব ড্যাশবোর্ড পোর্টালের জন্য শেয়ার্ড AI চ্যাট নেভিগেশন আইটেম
const CHAT_NAV_ITEM: DashboardNavItem = {
  label: "AI Chat",
  href: "/dashboard/chat",
  tooltip: "Ask RailSheba AI Assistant",
  icon: MessageSquare,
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
    label: "My Bookings",
    href: "/dashboard/user/bookings",
    tooltip: "View Your Bookings",
    icon: ClipboardList,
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
  CHAT_NAV_ITEM,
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
    label: "Trains & Coaches",
    href: "/dashboard/operator/trains",
    tooltip: "Add, Manage & Delete Trains",
    icon: TrainFront,
  },
  {
    label: "Seat Manifest",
    href: "/dashboard/operator/manifest",
    tooltip: "Passenger & Coach Manifest",
    icon: ClipboardList,
  },
  CHAT_NAV_ITEM,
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
    tooltip: "Add, Manage & Delete Trains",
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
  CHAT_NAV_ITEM,
]

export function isUserRole(rawRole?: string | null): rawRole is UserRole {
  return rawRole === "user" || rawRole === "operator" || rawRole === "admin"
}

export function normalizeUserRole(rawRole?: string | null): UserRole {
  return isUserRole(rawRole) ? rawRole : "user"
}

// প্রতিটি রোলের নিজস্ব ড্যাশবোর্ড হোম রাউট রিটার্ন করে
export function getDashboardHomeForRole(rawRole?: string | null): string {
  if (rawRole === "admin") {
    return "/dashboard/admin"
  }
  if (rawRole === "operator") {
    return "/dashboard/operator"
  }
  if (rawRole === "user") {
    return "/dashboard/user"
  }
  return "/login"
}

// শুধুমাত্র নির্দিষ্ট রোলের মেনু আইটেম রিটার্ন করার রিইউজেবল ফাংশন (রোল না থাকলে কোনো মেনু দেখাবে না)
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
  return []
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
    portalLabel: "Portal",
    badgeClass: "border-slate-200 bg-slate-50 text-slate-600",
  }
}
