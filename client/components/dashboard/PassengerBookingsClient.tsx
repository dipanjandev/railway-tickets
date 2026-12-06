"use client"

import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { toast } from "@/components/ui/toast"
import { ApiClientError, apiFetch } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import {
  CLASS_DISPLAY_META,
  type BookingPaymentStatus,
  type BookingStatus,
  type MyBookingsResponseDto,
  type SavedBookingResponseDto,
} from "@/types/booking"
import {
  AlertCircle,
  Armchair,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  RefreshCw,
  Search,
  Ticket,
  TrainFront,
  User,
} from "lucide-react"
import Link from "next/link"
import { useEffect, useState } from "react"

export interface PassengerBookingsClientProps {
  currentUserId: string
}

type BookingFilterValue = "ALL" | BookingStatus

const BOOKING_STATUS_META: Record<
  BookingStatus,
  { label: string; badgeClass: string }
> = {
  CONFIRMED: {
    label: "Confirmed",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  LOCKED: {
    label: "Seat Locked",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
  },
  CANCELLED: {
    label: "Cancelled",
    badgeClass: "border-red-200 bg-red-50 text-red-700",
  },
}

const PAYMENT_STATUS_META: Record<
  BookingPaymentStatus,
  { label: string; badgeClass: string }
> = {
  PAID: {
    label: "Paid",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  UNPAID: {
    label: "Unpaid",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
  },
  FAILED: {
    label: "Payment Failed",
    badgeClass: "border-red-200 bg-red-50 text-red-700",
  },
  CANCELLED: {
    label: "Payment Cancelled",
    badgeClass: "border-slate-200 bg-slate-100 text-slate-700",
  },
  REFUNDED: {
    label: "Refunded",
    badgeClass: "border-sky-200 bg-sky-50 text-sky-800",
  },
}

// যাত্রার তারিখ ("YYYY-MM-DD") মানুষের পড়ার উপযোগী ফরম্যাটে দেখানোর হেল্পার
function formatJourneyDate(journeyDate: string): string {
  const parsed = new Date(`${journeyDate}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) {
    return journeyDate
  }
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(parsed)
}

// বুকিং তৈরির সময় ("createdAt") সংক্ষিপ্ত তারিখ ও সময়ে রূপান্তরের হেল্পার
function formatBookedTimestamp(isoDate: string): string {
  const parsed = new Date(isoDate)
  if (Number.isNaN(parsed.getTime())) {
    return isoDate
  }
  return new Intl.DateTimeFormat("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(parsed)
}

// লগইন করা যাত্রীর সব বুকিং ব্যাকএন্ড থেকে লোড করে এবং স্পষ্টভাবে কার্ড আকারে প্রদর্শন করে
export function PassengerBookingsClient({
  currentUserId,
}: Readonly<PassengerBookingsClientProps>) {
  const [bookings, setBookings] = useState<SavedBookingResponseDto[]>([])
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [activeFilter, setActiveFilter] = useState<BookingFilterValue>("ALL")
  const [reloadNonce, setReloadNonce] = useState<number>(0)

  useEffect(() => {
    let isMounted = true

    async function loadBookings(): Promise<void> {
      setIsLoading(true)
      setErrorMessage(null)

      try {
        // প্রমাণিত ইউজার সেশন অনুযায়ী নিজের বুকিং তালিকা আনা হচ্ছে (/api/v1/bookings/my-bookings)
        const data = await apiFetch<MyBookingsResponseDto>(
          "/bookings/my-bookings",
          {
            headers: {
              "x-user-id": currentUserId,
            },
          }
        )

        if (!isMounted) {
          return
        }

        setBookings(data.bookings)
      } catch (error: unknown) {
        if (!isMounted) {
          return
        }
        const message =
          error instanceof ApiClientError
            ? error.message
            : error instanceof Error
              ? error.message
              : "Failed to load your bookings."

        setErrorMessage(message)
        toast.add({
          title: "Could not load bookings",
          description: message,
          type: "error",
        })
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    void loadBookings()

    return () => {
      isMounted = false
    }
  }, [currentUserId, reloadNonce])

  const confirmedCount = bookings.filter(
    (item) => item.status === "CONFIRMED"
  ).length
  const lockedCount = bookings.filter((item) => item.status === "LOCKED").length
  const cancelledCount = bookings.filter(
    (item) => item.status === "CANCELLED"
  ).length

  const filteredBookings =
    activeFilter === "ALL"
      ? bookings
      : bookings.filter((item) => item.status === activeFilter)

  const filterTabs: Array<{
    value: BookingFilterValue
    label: string
    count: number
  }> = [
    { value: "ALL", label: "All Bookings", count: bookings.length },
    { value: "CONFIRMED", label: "Confirmed", count: confirmedCount },
    { value: "LOCKED", label: "Pending Payment", count: lockedCount },
    { value: "CANCELLED", label: "Cancelled", count: cancelledCount },
  ]

  // ১. লোডিং স্কেলেটন অবস্থা
  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
            <Skeleton className="h-9 w-28 rounded-xl" />
            <Skeleton className="h-9 w-28 rounded-xl" />
            <Skeleton className="h-9 w-32 rounded-xl" />
          </div>
          <Skeleton className="h-9 w-24 rounded-xl" />
        </div>
        {[0, 1].map((item) => (
          <Card key={item} className="border-slate-200 bg-white shadow-xs">
            <CardContent className="space-y-4 p-6">
              <div className="flex items-center justify-between gap-4">
                <Skeleton className="h-6 w-48" />
                <Skeleton className="h-6 w-28 rounded-full" />
              </div>
              <Skeleton className="h-16 w-full rounded-xl" />
              <div className="flex items-center justify-between gap-4">
                <Skeleton className="h-5 w-44" />
                <Skeleton className="h-9 w-36 rounded-lg" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }

  // ২. এরর অবস্থা ও পুনরায় লোড করার বাটন
  if (errorMessage) {
    return (
      <Card className="border-red-200 bg-white shadow-xs">
        <CardContent className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600 ring-1 ring-red-200">
            <AlertCircle aria-hidden="true" className="h-6 w-6" />
          </span>
          <h2 className="text-base font-semibold text-slate-900">
            Unable to load your bookings
          </h2>
          <p className="mt-1 max-w-md text-sm text-slate-600">{errorMessage}</p>
          <Button
            type="button"
            onClick={() => setReloadNonce((prev) => prev + 1)}
            className="mt-5 bg-emerald-800 text-white hover:bg-emerald-700"
          >
            <RefreshCw aria-hidden="true" className="mr-2 h-4 w-4" />
            Try Again
          </Button>
        </CardContent>
      </Card>
    )
  }

  // ৩. কোনো বুকিং না থাকলে খালি অবস্থা (Empty State)
  if (bookings.length === 0) {
    return (
      <Card className="border-slate-200 bg-white shadow-xs">
        <CardContent className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
            <Ticket aria-hidden="true" className="h-6 w-6" />
          </span>
          <h2 className="text-base font-semibold text-slate-900">
            You have no bookings yet
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-slate-600">
            Search available trains, select your seats, and complete payment to
            manage your rail reservations here.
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
              Search Trains
            </Link>
          </div>
        </CardContent>
      </Card>
    )
  }

  // ৪. বুকিং তালিকা ও স্ট্যাটাস ফিল্টার বার
  return (
    <div className="space-y-5">
      {/* ফিল্টার ট্যাব ও রিফ্রেশ বাটন */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Filter bookings by status"
          className="flex flex-wrap items-center gap-2"
        >
          {filterTabs.map((tab) => {
            const isActive = activeFilter === tab.value
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveFilter(tab.value)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors",
                  isActive
                    ? "border-emerald-800 bg-emerald-800 text-white shadow-xs"
                    : "border-slate-200 bg-white text-slate-700 hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-900"
                )}
              >
                <span>{tab.label}</span>
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[11px] tabular-nums",
                    isActive
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-600"
                  )}
                >
                  {tab.count}
                </span>
              </button>
            )
          })}
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setReloadNonce((prev) => prev + 1)}
          className="self-start border-slate-200 bg-white text-slate-700 hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-900 sm:self-auto"
        >
          <RefreshCw aria-hidden="true" className="mr-1.5 h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      {/* নির্দিষ্ট ফিল্টারে কোনো ফলাফল না থাকলে বার্তা */}
      {filteredBookings.length === 0 ? (
        <Card className="border-slate-200 bg-white shadow-xs">
          <CardContent className="px-6 py-10 text-center">
            <p className="text-sm font-medium text-slate-700">
              No bookings match the selected status filter.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setActiveFilter("ALL")}
              className="mt-3 border-slate-200"
            >
              Show All Bookings
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredBookings.map((booking) => {
            const statusMeta = BOOKING_STATUS_META[booking.status]
            const paymentMeta = PAYMENT_STATUS_META[booking.paymentStatus]
            const classMeta = CLASS_DISPLAY_META[booking.classType]
            const canResumePayment =
              booking.status === "LOCKED" && booking.paymentStatus !== "PAID"

            return (
              <Card
                key={booking.bookingId}
                className="overflow-hidden border-slate-200 bg-white shadow-xs transition-shadow hover:shadow-sm"
              >
                <CardContent className="p-0">
                  {/* উপরের অংশ: ট্রেনের নাম, যাত্রার তারিখ ও বুকিং/পেমেন্ট স্ট্যাটাস */}
                  <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-800 text-white">
                        <TrainFront aria-hidden="true" className="h-4 w-4" />
                      </span>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base font-bold text-slate-900">
                            {booking.trainName}
                          </h2>
                          <Badge
                            variant="outline"
                            className="border-slate-200 bg-white font-mono text-xs text-slate-700"
                          >
                            #{booking.trainNumber}
                          </Badge>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1">
                            <Calendar
                              aria-hidden="true"
                              className="h-3.5 w-3.5 text-emerald-700"
                            />
                            {formatJourneyDate(booking.journeyDate)}
                          </span>
                          <span className="text-slate-300">•</span>
                          <span>
                            Ref:{" "}
                            <code className="font-mono font-semibold text-slate-800 select-all">
                              {booking.bookingId}
                            </code>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant="outline"
                        className={cn("text-xs font-semibold", statusMeta.badgeClass)}
                      >
                        {booking.status === "CONFIRMED" ? (
                          <CheckCircle2
                            aria-hidden="true"
                            className="mr-1 h-3 w-3"
                          />
                        ) : booking.status === "LOCKED" ? (
                          <Clock aria-hidden="true" className="mr-1 h-3 w-3" />
                        ) : null}
                        {statusMeta.label}
                      </Badge>
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-xs font-semibold",
                          paymentMeta.badgeClass
                        )}
                      >
                        {paymentMeta.label}
                      </Badge>
                    </div>
                  </div>

                  {/* মাঝের ও নিচের অংশ: রুট সেগমেন্ট, সিট/যাত্রী তথ্য এবং ভাড়া + অ্যাকশন */}
                  <div className="grid gap-5 p-5 lg:grid-cols-12 lg:items-center">
                    {/* রুট করিডোর */}
                    <div className="lg:col-span-5">
                      <p className="text-xs font-medium text-slate-500">
                        Journey Route
                      </p>
                      <div className="mt-1.5 flex items-center gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-900">
                            {booking.fromStation.name}
                          </p>
                          <p className="font-mono text-xs text-slate-500">
                            {booking.fromStation.code}
                          </p>
                        </div>
                        <ArrowRight
                          aria-hidden="true"
                          className="h-4 w-4 shrink-0 text-emerald-700"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-900">
                            {booking.toStation.name}
                          </p>
                          <p className="font-mono text-xs text-slate-500">
                            {booking.toStation.code}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* কোচ, ক্লাস, সিট ও যাত্রী তালিকা */}
                    <div className="space-y-2 lg:col-span-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant="outline"
                          className={cn("text-xs", classMeta.badgeClass)}
                        >
                          {classMeta.label}
                        </Badge>
                        <Badge
                          variant="outline"
                          className="border-slate-200 bg-slate-50 text-xs text-slate-700"
                        >
                          <Armchair
                            aria-hidden="true"
                            className="mr-1 h-3 w-3 text-emerald-700"
                          />
                          Coach {booking.coachName} • {booking.seatNumbers.join(", ")}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                        {booking.passengers.map((passenger) => (
                          <span
                            key={`${passenger.coachName}::${passenger.seatNumber}`}
                            className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-slate-700"
                          >
                            <User
                              aria-hidden="true"
                              className="h-3 w-3 text-slate-500"
                            />
                            {passenger.name} ({passenger.seatNumber})
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* মোট ভাড়া ও প্রযোজ্য অ্যাকশন */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 lg:col-span-3 lg:flex-col lg:items-end lg:border-t-0 lg:pt-0">
                      <div className="lg:text-right">
                        <p className="text-xs text-slate-500">
                          Total Fare ({booking.seatCount}{" "}
                          {booking.seatCount === 1 ? "Seat" : "Seats"})
                        </p>
                        <p className="text-lg font-bold text-slate-900 tabular-nums">
                          ৳{booking.fareBreakdown.totalFare.toLocaleString("en-US")}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Booked {formatBookedTimestamp(booking.createdAt)}
                        </p>
                      </div>

                      {canResumePayment ? (
                        <Link
                          href={`/payment/${encodeURIComponent(booking.bookingId)}`}
                          className={cn(
                            buttonVariants({ size: "sm" }),
                            "bg-emerald-800 text-white hover:bg-emerald-700"
                          )}
                        >
                          <CreditCard
                            aria-hidden="true"
                            className="mr-1.5 h-3.5 w-3.5"
                          />
                          Pay Now
                        </Link>
                      ) : (
                        <Link
                          href={`/trains/${encodeURIComponent(booking.trainId)}`}
                          className={cn(
                            buttonVariants({ variant: "outline", size: "sm" }),
                            "border-slate-200 bg-white text-slate-700 hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-900"
                          )}
                        >
                          View Train
                        </Link>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
