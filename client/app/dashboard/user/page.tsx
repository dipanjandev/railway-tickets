import { PortalHeader } from "@/components/dashboard/PortalHeader"
import { StatCard } from "@/components/dashboard/StatCard"
import { buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { ClipboardList, Clock, QrCode, Search, Ticket, User } from "lucide-react"
import Link from "next/link"

// সাধারণ যাত্রী (user) রোলের ড্যাশবোর্ড পৃষ্ঠা (docs/RULES.md Section 3.1 অনুযায়ী)
export default function UserDashboardPage() {
  return (
    <div className="space-y-6">
      {/* রিইউজেবল পোর্টাল হেডার */}
      <PortalHeader
        title="User Portal"
        description="View active seat locks, confirmed QR e-tickets, and upcoming rail journeys."
        badgeText="user"
        badgeClassName="border-slate-200 bg-slate-100 text-slate-700"
        icon={User}
        action={
          <Link
            href="/search"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
          >
            <Search aria-hidden="true" className="h-4 w-4" />
            <span>Search Trains</span>
          </Link>
        }
      />

      {/* রিইউজেবল স্ট্যাটাস কার্ডসমূহ */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Confirmed Tickets"
          value={0}
          hint="PNR-verified trips ready to board"
          icon={Ticket}
        />
        <StatCard
          label="Active Seat Locks"
          value={0}
          hint="5-minute checkout holds in progress"
          icon={Clock}
          iconClassName="text-amber-600"
        />
        <StatCard
          label="Seat Limit per Schedule"
          value="Max 4"
          hint="Segment-aware booking across coaches"
          icon={QrCode}
        />
      </div>

      {/* ই-টিকিট তালিকা প্লেসহোল্ডার (পরবর্তীতে /api/v1/bookings/my-tickets যুক্ত হবে) */}
      <Card className="border-slate-200 bg-white">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base font-semibold text-slate-900">
              My E-Tickets &amp; Booking History
            </CardTitle>
            <CardDescription className="text-sm text-slate-600">
              Confirmed tickets, QR boarding passes, and cancellation options
              will appear here once connected to the booking API.
            </CardDescription>
          </div>
          <Link
            href="/dashboard/user/bookings"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "shrink-0 border-slate-200 bg-white text-slate-700 hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-900"
            )}
          >
            <ClipboardList aria-hidden="true" className="mr-1.5 h-4 w-4" />
            View My Bookings
          </Link>
        </CardHeader>
        <CardContent>
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-6 py-10 text-center">
            <p className="text-sm font-medium text-slate-700">
              No bookings loaded yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Search a train route and complete checkout to see your PNR and QR
              ticket here.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
