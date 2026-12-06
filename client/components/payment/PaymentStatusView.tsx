import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import {
  Ban,
  CheckCircle2,
  ClipboardList,
  LayoutDashboard,
  RotateCcw,
  TrainFront,
  XCircle,
} from "lucide-react"
import Link from "next/link"

export type PaymentResultStatus = "success" | "fail" | "cancel"

export type RawSearchParams = Record<string, string | string[] | undefined>

export interface PaymentStatusQueryMeta {
  bookingId?: string
  tranId?: string
}

interface StatusVariantConfig {
  badgeLabel: string
  title: string
  description: string
  iconWrapperClass: string
  badgeClass: string
  cardBorderClass: string
  primaryButtonClass: string
}

const STATUS_CONFIG: Record<PaymentResultStatus, StatusVariantConfig> = {
  success: {
    badgeLabel: "Payment Confirmed",
    title: "Payment Successful",
    description:
      "Thank you! Your ticket payment has been received. Click below to view your bookings in your dashboard.",
    iconWrapperClass: "bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
    cardBorderClass: "border-emerald-200/80",
    primaryButtonClass: "bg-emerald-600 text-white hover:bg-emerald-700",
  },
  fail: {
    badgeLabel: "Payment Failed",
    title: "Payment Could Not Be Completed",
    description:
      "Your transaction did not go through. No confirmed charge was applied—please try again or pick another payment method.",
    iconWrapperClass: "bg-red-50 text-red-600 ring-1 ring-red-200",
    badgeClass: "border-red-200 bg-red-50 text-red-700",
    cardBorderClass: "border-red-200/80",
    primaryButtonClass: "bg-slate-900 text-white hover:bg-slate-800",
  },
  cancel: {
    badgeLabel: "Payment Cancelled",
    title: "Payment Was Cancelled",
    description:
      "You cancelled the checkout session before completing payment. You can resume checkout before your seat lock expires.",
    iconWrapperClass: "bg-amber-50 text-amber-600 ring-1 ring-amber-200",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
    cardBorderClass: "border-amber-200/80",
    primaryButtonClass: "bg-slate-900 text-white hover:bg-slate-800",
  },
}

function getSingleParam(value: string | string[] | undefined): string | undefined {
  if (typeof value === "string") {
    const trimmed = value.trim()
    return trimmed.length > 0 ? trimmed : undefined
  }
  if (Array.isArray(value) && typeof value[0] === "string") {
    const trimmed = value[0].trim()
    return trimmed.length > 0 ? trimmed : undefined
  }
  return undefined
}

// কুয়েরি প্যারামিটার থেকে নিরাপদে bookingId ও tran_id বের করে আনা হচ্ছে
export function extractPaymentStatusQuery(
  searchParams: RawSearchParams
): PaymentStatusQueryMeta {
  return {
    bookingId: getSingleParam(searchParams.bookingId),
    tranId: getSingleParam(searchParams.tran_id) ?? getSingleParam(searchParams.tranId),
  }
}

export interface PaymentStatusViewProps {
  status: PaymentResultStatus
  query?: PaymentStatusQueryMeta
}

// পেমেন্টের ফলাফল (success, fail, cancel) দেখানোর জন্য মিনিমালিস্টিক শেয়ার্ড UI কার্ড
export function PaymentStatusView({
  status,
  query,
}: Readonly<PaymentStatusViewProps>) {
  const config = STATUS_CONFIG[status]
  const bookingId = query?.bookingId
  const tranId = query?.tranId

  const retryHref = bookingId
    ? `/payment/${encodeURIComponent(bookingId)}`
    : "/traininfo"

  return (
    <main className="mx-auto flex min-h-[70vh] max-w-xl items-center justify-center px-4 py-12 sm:px-6">
      <Card
        className={cn(
          "w-full bg-white shadow-sm",
          config.cardBorderClass
        )}
      >
        <CardContent className="flex flex-col items-center p-8 text-center sm:p-10">
          <div
            className={cn(
              "mb-5 flex h-14 w-14 items-center justify-center rounded-full",
              config.iconWrapperClass
            )}
          >
            {status === "success" ? (
              <CheckCircle2 aria-hidden="true" className="h-7 w-7" />
            ) : status === "fail" ? (
              <XCircle aria-hidden="true" className="h-7 w-7" />
            ) : (
              <Ban aria-hidden="true" className="h-7 w-7" />
            )}
          </div>

          <Badge
            variant="outline"
            className={cn("mb-3 text-xs font-semibold", config.badgeClass)}
          >
            {config.badgeLabel}
          </Badge>

          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {config.title}
          </h1>

          <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-600">
            {config.description}
          </p>

          {bookingId || tranId ? (
            <div className="mt-6 w-full space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-left text-xs text-slate-600">
              {bookingId ? (
                <div className="flex items-center justify-between gap-2">
                  <span>Booking ID</span>
                  <code className="font-mono font-semibold text-slate-900">
                    {bookingId}
                  </code>
                </div>
              ) : null}
              {tranId ? (
                <div className="flex items-center justify-between gap-2">
                  <span>Transaction ID</span>
                  <code className="font-mono font-semibold text-slate-900">
                    {tranId}
                  </code>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="mt-7 flex w-full flex-col gap-3 sm:flex-row sm:justify-center">
            {status === "success" ? (
              <>
                <Link
                  href="/dashboard/user/bookings"
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    config.primaryButtonClass
                  )}
                >
                  <ClipboardList aria-hidden="true" className="mr-2 h-4 w-4" />
                  View My Bookings
                </Link>
                <Link
                  href="/traininfo"
                  className={cn(
                    buttonVariants({ variant: "outline", size: "lg" }),
                    "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                  )}
                >
                  <TrainFront aria-hidden="true" className="mr-2 h-4 w-4" />
                  Browse Trains
                </Link>
              </>
            ) : (
              <>
                <Link
                  href={retryHref}
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    config.primaryButtonClass
                  )}
                >
                  <RotateCcw aria-hidden="true" className="mr-2 h-4 w-4" />
                  {bookingId
                    ? status === "cancel"
                      ? "Return to Payment"
                      : "Try Payment Again"
                    : "Browse Trains"}
                </Link>
                <Link
                  href="/dashboard"
                  className={cn(
                    buttonVariants({ variant: "outline", size: "lg" }),
                    "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                  )}
                >
                  <LayoutDashboard aria-hidden="true" className="mr-2 h-4 w-4" />
                  Dashboard
                </Link>
              </>
            )}
          </div>
        </CardContent>
      </Card>
    </main>
  )
}
