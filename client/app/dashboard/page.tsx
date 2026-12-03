import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { ArrowRight, Headset, ShieldCheck, User } from "lucide-react"
import Link from "next/link"
import type { ComponentType } from "react"

interface RolePortalCard {
  title: string
  roleKey: string
  description: string
  href: string
  highlights: readonly string[]
  icon: ComponentType<{ className?: string }>
  badgeClass: string
}

// সিস্টেমের ৩ ধরনের ব্যবহারকারীর জন্য ৩টি আলাদা পোর্টাল কার্ড
const ROLE_PORTALS: readonly RolePortalCard[] = [
  {
    title: "User Portal",
    roleKey: "user",
    description:
      "Passenger workspace for searching trains, checking live seat locks, downloading QR e-tickets, and cancelling bookings.",
    href: "/dashboard/user",
    highlights: [
      "Upcoming Trips & PNR",
      "5-Min Seat Lock Timer",
      "QR Boarding Pass",
    ],
    icon: User,
    badgeClass: "border-slate-200 bg-slate-100 text-slate-800",
  },
  {
    title: "Operator Portal",
    roleKey: "operator",
    description:
      "Station staff & TTE workspace for verifying QR e-tickets, updating daily schedule statuses, and viewing seat manifests.",
    href: "/dashboard/operator",
    highlights: [
      "PNR / QR Verification",
      "ACTIVE / DELAYED Updates",
      "Passenger Seat Manifest",
    ],
    icon: Headset,
    badgeClass: "border-amber-200 bg-amber-50 text-amber-900",
  },
  {
    title: "Admin Portal",
    roleKey: "admin",
    description:
      "Master administration for stations, train routes, coaches, fares, daily schedules, operator roles, and SSLCommerz audits.",
    href: "/dashboard/admin",
    highlights: [
      "Stations & Trains Setup",
      "User Role Promotion",
      "SSLCommerz Payments Audit",
    ],
    icon: ShieldCheck,
    badgeClass: "border-emerald-200 bg-emerald-800 text-white",
  },
]

export default function DashboardOverviewPage() {
  return (
    <div className="space-y-6">
      {/* ড্যাশবোর্ড স্বাগতম সেকশন */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          RailSheba Role Workspaces
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
          Select a portal below to view or build features for Passenger (user),
          Operator (operator), or Admin (admin) workflows.
        </p>
      </div>

      {/* ৩টি রোলের পোর্টাল কার্ড */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {ROLE_PORTALS.map((portal) => {
          const Icon = portal.icon

          return (
            <Card
              key={portal.href}
              className="flex flex-col justify-between border-slate-200 bg-white shadow-xs transition-shadow hover:shadow-md"
            >
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200">
                    <Icon aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <Badge variant="outline" className={portal.badgeClass}>
                    {portal.roleKey}
                  </Badge>
                </div>
                <CardTitle className="mt-3 text-lg font-bold text-slate-900">
                  {portal.title}
                </CardTitle>
                <CardDescription className="text-sm leading-relaxed text-slate-600">
                  {portal.description}
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-4">
                <ul className="space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600">
                  {portal.highlights.map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 rounded-full bg-emerald-700"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <Link
                  href={portal.href}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
                >
                  <span>Open {portal.title}</span>
                  <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </Link>
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
