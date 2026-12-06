import { PassengerBookingsClient } from "@/components/dashboard/PassengerBookingsClient"
import { PortalHeader } from "@/components/dashboard/PortalHeader"
import { buttonVariants } from "@/components/ui/button"
import { requireDashboardRole } from "@/lib/dashboard-auth"
import { cn } from "@/lib/utils"
import { ArrowLeft, ClipboardList, Search } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"

export const metadata: Metadata = {
  title: "My Bookings | RailSheba",
  description: "View your confirmed and active railway ticket bookings.",
}

// যাত্রীর (user) ড্যাশবোর্ডের ভেতরে বুকিং তালিকা লোড ও দেখানোর পৃষ্ঠা (/dashboard/user/bookings)
export default async function PassengerBookingsPage() {
  // শুধুমাত্র লগইন করা যাত্রী ("user" রোল) এই পেজে প্রবেশ করতে পারবেন
  const currentUser = await requireDashboardRole("user")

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

      {/* লগইন করা যাত্রীর বুকিং লোড করার ক্লায়েন্ট কম্পোনেন্ট */}
      <PassengerBookingsClient currentUserId={currentUser.id} />
    </div>
  )
}
