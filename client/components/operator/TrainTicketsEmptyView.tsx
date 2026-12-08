import { PortalHeader } from "@/components/dashboard/PortalHeader"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { ArrowLeft, Ticket } from "lucide-react"
import Link from "next/link"

interface TrainTicketsEmptyViewProps {
  portalRole: "admin" | "operator"
  trainId: string
}

// নির্দিষ্ট একটি ট্রেনের টিকিট তালিকা দেখানোর খালি প্লেসহোল্ডার ভিউ (পরবর্তীতে API ডেটা যুক্ত হবে)
export function TrainTicketsEmptyView({
  portalRole,
  trainId,
}: Readonly<TrainTicketsEmptyViewProps>) {
  const trainsHref =
    portalRole === "admin"
      ? "/dashboard/admin/trains"
      : "/dashboard/operator/trains"

  return (
    <div className="space-y-6">
      <PortalHeader
        title="Train Tickets"
        description={`Booked tickets for train ID: ${trainId}`}
        badgeText={portalRole}
        badgeClassName={
          portalRole === "admin"
            ? "border-emerald-800 bg-emerald-800 text-white"
            : "border-amber-200 bg-amber-50 text-amber-900"
        }
        icon={Ticket}
        action={
          <Link
            href={trainsHref}
            className={cn(
              buttonVariants({ variant: "outline", size: "default" }),
              "border-slate-200 bg-white text-slate-700 hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-900"
            )}
          >
            <ArrowLeft aria-hidden="true" className="mr-1.5 h-4 w-4" />
            <span>Back to Trains</span>
          </Link>
        }
      />

      <Card className="border-slate-200 bg-white shadow-xs">
        <CardContent className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <Ticket
            aria-hidden="true"
            className="mb-3 h-8 w-8 text-emerald-700"
          />
          <p className="text-sm font-semibold text-slate-900">
            No tickets loaded yet
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Ticket records for this train will be implemented here later.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
