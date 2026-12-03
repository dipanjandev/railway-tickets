import { DashboardFeatureCard } from "@/components/dashboard/DashboardFeatureCard"
import { PortalHeader } from "@/components/dashboard/PortalHeader"
import { CalendarClock, ClipboardList, Headset, QrCode } from "lucide-react"

// অপারেটর (operator) রোলের ড্যাশবোর্ড পৃষ্ঠা (docs/RULES.md Section 3.2 অনুযায়ী)
export default function OperatorDashboardPage() {
  return (
    <div className="space-y-6">
      {/* রিইউজেবল পোর্টাল হেডার */}
      <PortalHeader
        title="Operator Portal"
        description="Verify passenger QR e-tickets, manage live trip statuses, and inspect coach seat manifests."
        badgeText="operator"
        badgeClassName="border-amber-200 bg-amber-50 text-amber-900"
        icon={Headset}
        iconBgClassName="bg-amber-600 text-white"
      />

      {/* রিইউজেবল ফিচার কার্ড দিয়ে অপারেটরের ৩টি কাজের সেকশন */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <DashboardFeatureCard
          title="QR & PNR Verification"
          description="Validate passenger PNR codes or QR tokens at station gates and onboard trains."
          icon={QrCode}
          footerTag="/api/v1/operator/tickets/verify"
          href="/dashboard/operator/verify"
          actionLabel="Open"
        />

        <DashboardFeatureCard
          title="Daily Schedule Status"
          description="Update live trip status between ACTIVE, DELAYED, and CANCELLED for assigned schedules."
          icon={CalendarClock}
          iconWrapperClassName="bg-amber-50 text-amber-800 ring-1 ring-amber-200"
          footerTag="/api/v1/operator/schedules/:id/status"
          href="/dashboard/operator/schedules"
          actionLabel="Open"
        />

        <DashboardFeatureCard
          title="Passenger Seat Manifest"
          description="Inspect coach-by-coach occupied, locked, and available seats per trip schedule."
          icon={ClipboardList}
          iconWrapperClassName="bg-slate-100 text-slate-800 ring-1 ring-slate-200"
          footerTag="/api/v1/operator/schedules/:id/manifest"
          href="/dashboard/operator/manifest"
          actionLabel="Open"
        />
      </div>
    </div>
  )
}
