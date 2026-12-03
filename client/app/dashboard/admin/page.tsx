import { DashboardFeatureCard } from "@/components/dashboard/DashboardFeatureCard"
import { PortalHeader } from "@/components/dashboard/PortalHeader"
import {
  CalendarClock,
  CreditCard,
  MapPin,
  ShieldCheck,
  TrainFront,
  UserCog,
} from "lucide-react"
import type { ComponentType } from "react"

interface AdminCapabilityCard {
  title: string
  description: string
  endpointHint: string
  href: string
  icon: ComponentType<{ className?: string }>
}

// docs/RULES.md (Section 3.3) অনুযায়ী অ্যাডমিনের সকল কার্যকারিতা
const ADMIN_CAPABILITIES: readonly AdminCapabilityCard[] = [
  {
    title: "Manage Stations",
    description:
      "Create railway stations, manage unique station codes, cities, and route distances.",
    endpointHint: "/api/v1/admin/stations",
    href: "/dashboard/admin/stations",
    icon: MapPin,
  },
  {
    title: "Manage Trains & Coaches",
    description:
      "Configure train routes with StopOrder, SHOVON_CHAIR / SNIGDHA / AC_B coaches, and fareConfig.",
    endpointHint: "/api/v1/admin/trains",
    href: "/dashboard/admin/trains",
    icon: TrainFront,
  },
  {
    title: "Manage Daily Schedules",
    description:
      "Publish daily trip schedules and control ACTIVE, DELAYED, or CANCELLED states.",
    endpointHint: "/api/v1/admin/schedules",
    href: "/dashboard/admin/schedules",
    icon: CalendarClock,
  },
  {
    title: "User & Operator Roles",
    description:
      "Promote registered accounts between user (Passenger), operator, and admin.",
    endpointHint: "/api/v1/users",
    href: "/dashboard/admin/users",
    icon: UserCog,
  },
  {
    title: "SSLCommerz Payments Audit",
    description:
      "Review initiated, paid, failed, and refunded SSLCommerz gateway records.",
    endpointHint: "/api/v1/payments",
    href: "/dashboard/admin/payments",
    icon: CreditCard,
  },
]

// অ্যাডমিন (admin) রোলের ড্যাশবোর্ড পৃষ্ঠা (docs/RULES.md Section 3.3 অনুযায়ী)
export default function AdminDashboardPage() {
  return (
    <div className="space-y-6">
      {/* রিইউজেবল পোর্টাল হেডার */}
      <PortalHeader
        title="Admin Portal"
        description="Full system control for railway master data, daily schedules, operator roles, and SSLCommerz audits."
        badgeText="admin"
        badgeClassName="border-emerald-800 bg-emerald-800 text-white"
        icon={ShieldCheck}
      />

      {/* রিইউজেবল ফিচার কার্ড দিয়ে অ্যাডমিনের সব মডিউল */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {ADMIN_CAPABILITIES.map((item) => (
          <DashboardFeatureCard
            key={item.title}
            title={item.title}
            description={item.description}
            icon={item.icon}
            footerTag={item.endpointHint}
            href={item.href}
            actionLabel="Open"
          />
        ))}
      </div>
    </div>
  )
}
