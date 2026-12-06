import { PortalHeader } from "@/components/dashboard/PortalHeader"
import { buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { requireDashboardRole } from "@/lib/dashboard-auth"
import { cn } from "@/lib/utils"
import { ArrowLeft, ClipboardList, Search, Ticket } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"

export const metadata: Metadata = {
  title: "My Bookings | RailSheba",
  description: "View your confirmed and active railway ticket bookings.",
}

// যাত্রীর (user) ড্যাশবোর্ডের ভেতরে বুকিং তালিকা দেখানোর পৃষ্ঠা (/dashboard/user/bookings)
// পরবর্তীতে এখানে /api/v1/bookings থেকে প্রকৃত বুকিং ডেটা লোড ও রেন্ডার করা হবে
export default async function PassengerBookingsPage() {
  // শুধুমাত্র লগইন করা যাত্রী ("user" রোল) এই পেজে প্রবেশ করতে পারবেন
  await requireDashboardRole("user")

  return (
    <div className="space-y-6">
      {/* পোর্টালের শীর্ষ হেডার: শিরোনাম, বিবরণ এবং নতুন ট্রেন সার্চ করার বাটন */}
      <PortalHeader
        title="My Bookings"
        description="Track your railway ticket reservations, payment confirmations, and upcoming trips."
        badgeText="user"
        badgeClassName="border-slate-200 bg-slate-100 text-slate-700"
        icon={ClipboardList}
        action={
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/dashboard/user"
              className={cn(
                buttonVariants({ variant: "outline", size: "default" }),
                "border-slate-200 bg-white text-slate-700 hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-900"
              )}
            >
              <ArrowLeft aria-hidden="true" className="mr-1.5 h-4 w-4" />
              <span>Overview</span>
            </Link>
            <Link
              href="/search"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
            >
              <Search aria-hidden="true" className="h-4 w-4" />
              <span>Search Trains</span>
            </Link>
          </div>
        }
      />

      {/* বর্তমানে খালি অবস্থা (Empty State): পরবর্তীতে API থেকে বুকিং ডেটা এখানে দেখানো হবে */}
      <Card className="border-slate-200 bg-white shadow-xs">
        <CardHeader>
          <CardTitle className="text-base font-semibold text-slate-900">
            Passenger Bookings
          </CardTitle>
          <CardDescription className="text-sm text-slate-600">
            Your confirmed tickets and seat lock reservations will appear here
            once booking data loading is enabled.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/80 px-6 py-14 text-center">
            <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
              <Ticket aria-hidden="true" className="h-6 w-6" />
            </span>
            <h2 className="text-base font-semibold text-slate-900">
              No bookings loaded yet
            </h2>
            <p className="mt-1.5 max-w-md text-sm text-slate-600">
              This passenger bookings page is ready inside your dashboard. Live
              booking history and e-ticket details will be connected here next.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/search"
                className={cn(
                  buttonVariants({ size: "default" }),
                  "bg-emerald-800 text-white hover:bg-emerald-700"
                )}
              >
                <Search aria-hidden="true" className="mr-2 h-4 w-4" />
                Book a Train Ticket
              </Link>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
