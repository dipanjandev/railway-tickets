"use client"

import { PortalHeader } from "@/components/dashboard/PortalHeader"
import { StatCard } from "@/components/dashboard/StatCard"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { toast } from "@/components/ui/toast"
import { ApiClientError, apiFetch } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import {
  CLASS_DISPLAY_META,
  type BookingPaymentStatus,
  type BookingStatus,
  type OperatorTrainBookingItemDto,
  type TrainBookingsResponseDto,
} from "@/types/booking"
import {
  AlertCircle,
  Armchair,
  ArrowLeft,
  ArrowRight,
  Banknote,
  Calendar,
  CheckCircle2,
  Mail,
  Phone,
  RefreshCw,
  Search,
  Ticket,
  Users,
  X,
} from "lucide-react"
import Link from "next/link"
import { useEffect, useMemo, useState } from "react"

export interface TrainBookingsClientProps {
  portalRole: "admin" | "operator"
  trainId: string
  currentUserId: string
}

type BookingStatusFilter = "ALL" | BookingStatus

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
    label: "Failed",
    badgeClass: "border-red-200 bg-red-50 text-red-700",
  },
  CANCELLED: {
    label: "Cancelled",
    badgeClass: "border-slate-200 bg-slate-100 text-slate-700",
  },
  REFUNDED: {
    label: "Refunded",
    badgeClass: "border-sky-200 bg-sky-50 text-sky-800",
  },
}

const STATUS_FILTER_TABS: ReadonlyArray<{
  value: BookingStatusFilter
  label: string
}> = [
  { value: "ALL", label: "All" },
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "LOCKED", label: "Locked" },
  { value: "CANCELLED", label: "Cancelled" },
]

// যাত্রার তারিখ ("YYYY-MM-DD") সহজবোধ্য ফরম্যাটে দেখানোর হেল্পার
function formatJourneyDate(journeyDate: string): string {
  const parsed = new Date(`${journeyDate}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) {
    return journeyDate
  }
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(parsed)
}

// বুকিং তৈরির timestamp তারিখ ও সময়সহ ফরম্যাট করার হেল্পার
function formatBookedAt(isoDate: string): string {
  const parsed = new Date(isoDate)
  if (Number.isNaN(parsed.getTime())) {
    return isoDate
  }
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(parsed)
}

// সার্চ ইনপুটের সাথে বুকিং রেকর্ড মিলে কি না যাচাইয়ের হেল্পার
function matchesBookingSearch(
  booking: OperatorTrainBookingItemDto,
  normalizedQuery: string
): boolean {
  if (!normalizedQuery) {
    return true
  }

  // খড়ের গাদা থেকে সুই খুজার মত ব্যপার তাই এখানে haystacks ব্যবহার করা হয়েছে।
  const haystacks: string[] = [
    booking.bookingId,
    booking.pnr ?? "",
    booking.bookedBy?.name ?? "",
    booking.bookedBy?.email ?? "",
    booking.bookedBy?.phone ?? "",
    booking.coachName,
    booking.fromStation.name,
    booking.fromStation.code,
    booking.toStation.name,
    booking.toStation.code,
    ...booking.seatNumbers,
    ...booking.passengers.map((passenger) => passenger.name),
  ]

  return haystacks.some((value) =>
    value.toLowerCase().includes(normalizedQuery)
  )
}

// অপারেটর ও অ্যাডমিনের জন্য নির্দিষ্ট ট্রেনের সব বুকিং তালিকা ও সারসংক্ষেপ প্রদর্শনের কম্পোনেন্ট
export function TrainBookingsClient({
  portalRole,
  trainId,
  currentUserId,
}: Readonly<TrainBookingsClientProps>) {
  const [data, setData] = useState<TrainBookingsResponseDto | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<BookingStatusFilter>("ALL")
  const [journeyDateFilter, setJourneyDateFilter] = useState<string>("")
  const [searchTerm, setSearchTerm] = useState<string>("")
  const [reloadNonce, setReloadNonce] = useState<number>(0)

  const trainsHref =
    portalRole === "admin"
      ? "/dashboard/admin/trains"
      : "/dashboard/operator/trains"

  // Express API (/api/v1/bookings/train/:trainId) থেকে নির্দিষ্ট ট্রেনের বুকিং ও সামারি লোড করা হচ্ছে
  useEffect(() => {
    let isMounted = true
    const showToastOnError = reloadNonce > 0

    const params = new URLSearchParams()
    if (journeyDateFilter) {
      params.set("journeyDate", journeyDateFilter)
    }

    const queryString = params.toString()
    const path = queryString
      ? `/bookings/train/${encodeURIComponent(trainId)}?${queryString}`
      : `/bookings/train/${encodeURIComponent(trainId)}`

    apiFetch<TrainBookingsResponseDto>(path, {
      headers: {
        "x-user-id": currentUserId,
      },
    })
      .then((response) => {
        if (!isMounted) {
          return
        }
        setData(response)
        setErrorMessage(null)
      })
      .catch((error: unknown) => {
        if (!isMounted) {
          return
        }
        const message =
          error instanceof ApiClientError
            ? error.message
            : error instanceof Error
              ? error.message
              : "Failed to load train bookings."

        setErrorMessage(message)
        if (showToastOnError) {
          toast.add({
            title: "Could not refresh bookings",
            description: message,
            type: "error",
          })
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false)
        }
      })

    return () => {
      isMounted = false
    }
  }, [trainId, currentUserId, journeyDateFilter, reloadNonce])

  function handleRefresh(): void {
    setIsLoading(true)
    setErrorMessage(null)
    setReloadNonce((prev) => prev + 1)
  }

  function handleDateFilterChange(nextDate: string): void {
    setIsLoading(true)
    setErrorMessage(null)
    setJourneyDateFilter(nextDate)
  }

  function handleClearAllFilters(): void {
    setStatusFilter("ALL")
    setSearchTerm("")
    if (journeyDateFilter) {
      handleDateFilterChange("")
    }
  }

  const bookings = useMemo(() => data?.bookings ?? [], [data])

  const filteredBookings = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase()
    return bookings.filter((booking) => {
      if (statusFilter !== "ALL" && booking.status !== statusFilter) {
        return false
      }
      return matchesBookingSearch(booking, normalizedSearch)
    })
  }, [bookings, statusFilter, searchTerm])

  const statusCounts = useMemo<Record<BookingStatusFilter, number>>(() => {
    return {
      ALL: bookings.length,
      CONFIRMED: bookings.filter((item) => item.status === "CONFIRMED").length,
      LOCKED: bookings.filter((item) => item.status === "LOCKED").length,
      CANCELLED: bookings.filter((item) => item.status === "CANCELLED").length,
    }
  }, [bookings])

  const headerTitle = data
    ? `${data.train.name} (#${data.train.trainNumber}) — Bookings`
    : "Train Bookings"

  const headerDescription = data
    ? `Passenger bookings, coach/seat allocations, and revenue overview for ${data.train.name}.`
    : `Loading booking records for train ID: ${trainId}`

  const hasActiveFilters =
    statusFilter !== "ALL" ||
    journeyDateFilter.trim().length > 0 ||
    searchTerm.trim().length > 0

  return (
    <div className="space-y-6">
      <PortalHeader
        title={headerTitle}
        description={headerDescription}
        badgeText={portalRole}
        badgeClassName={
          portalRole === "admin"
            ? "border-emerald-800 bg-emerald-800 text-white"
            : "border-amber-200 bg-amber-50 text-amber-900"
        }
        icon={Ticket}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleRefresh}
              disabled={isLoading}
              className="border-slate-200 bg-white text-slate-700 hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-900"
            >
              <RefreshCw
                aria-hidden="true"
                className={cn("mr-1.5 h-4 w-4", isLoading && "animate-spin")}
              />
              <span>Refresh</span>
            </Button>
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
          </div>
        }
      />

      {isLoading && !data ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((item) => (
              <Card key={item} className="border-slate-200 bg-white">
                <CardHeader className="pb-2">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="mt-2 h-7 w-20" />
                </CardHeader>
                <CardContent>
                  <Skeleton className="h-3.5 w-36" />
                </CardContent>
              </Card>
            ))}
          </div>
          <Card className="border-slate-200 bg-white">
            <CardContent className="space-y-3 p-6">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </CardContent>
          </Card>
        </div>
      ) : null}

      {errorMessage ? (
        <Card className="border-red-200 bg-red-50/70 shadow-xs">
          <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertCircle
                aria-hidden="true"
                className="mt-0.5 h-5 w-5 shrink-0 text-red-700"
              />
              <div>
                <p className="text-sm font-semibold text-red-900">
                  Failed to load bookings for this train
                </p>
                <p className="mt-0.5 text-xs text-red-700">{errorMessage}</p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              className="border-red-200 bg-white text-red-800 hover:bg-red-100"
            >
              Try Again
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {data ? (
        <>
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total Bookings"
              value={data.summary.totalBookings}
              hint={`${data.summary.lockedCount} locked · ${data.summary.cancelledCount} cancelled`}
              icon={Ticket}
              iconClassName="text-emerald-700"
            />
            <StatCard
              label="Confirmed"
              value={data.summary.confirmedCount}
              hint="Verified active reservations"
              icon={CheckCircle2}
              iconClassName="text-emerald-700"
            />
            <StatCard
              label="Seats Booked"
              value={data.summary.totalSeatsBooked}
              hint="Across confirmed & active locks"
              icon={Armchair}
              iconClassName="text-sky-700"
            />
            <StatCard
              label="Paid Revenue"
              value={`BDT ${data.summary.paidRevenue.toLocaleString("en-US")}`}
              hint="Verified paid fare total"
              icon={Banknote}
              iconClassName="text-emerald-700"
            />
          </section>

          <Card className="border-slate-200 bg-white shadow-xs">
            <CardHeader className="border-b border-slate-100 pb-4">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
                    <Users
                      aria-hidden="true"
                      className="h-4 w-4 text-emerald-700"
                    />
                    <span>Passenger Bookings</span>
                    <Badge
                      variant="outline"
                      className="border-slate-200 bg-slate-50 font-semibold text-slate-700 tabular-nums"
                    >
                      {filteredBookings.length}
                    </Badge>
                  </CardTitle>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {STATUS_FILTER_TABS.map((tab) => {
                    const active = statusFilter === tab.value
                    return (
                      <Button
                        key={tab.value}
                        type="button"
                        size="sm"
                        variant={active ? "default" : "outline"}
                        onClick={() => setStatusFilter(tab.value)}
                        className={cn(
                          active
                            ? "bg-emerald-800 text-white hover:bg-emerald-900"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        )}
                      >
                        <span>{tab.label}</span>
                        <span
                          className={cn(
                            "ml-1.5 rounded-full px-1.5 py-0.5 text-[11px] tabular-nums",
                            active
                              ? "bg-white/20 text-white"
                              : "bg-slate-100 text-slate-600"
                          )}
                        >
                          {statusCounts[tab.value]}
                        </span>
                      </Button>
                    )
                  })}
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  />
                  <Input
                    type="search"
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                    placeholder="Search by passenger name, account email, PNR, coach, or seat..."
                    className="border-slate-200 bg-white pl-9 text-sm"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Calendar
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                    />
                    <Input
                      type="date"
                      aria-label="Filter by journey date"
                      value={journeyDateFilter}
                      onChange={(event) =>
                        handleDateFilterChange(event.target.value)
                      }
                      className="w-43.75 border-slate-200 bg-white pl-9 text-sm"
                    />
                  </div>
                  {hasActiveFilters ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleClearAllFilters}
                      className="text-slate-600 hover:text-slate-900"
                    >
                      <X aria-hidden="true" className="mr-1 h-3.5 w-3.5" />
                      Clear
                    </Button>
                  ) : null}
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              {filteredBookings.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
                  <Ticket
                    aria-hidden="true"
                    className="mb-3 h-8 w-8 text-emerald-700"
                  />
                  <p className="text-sm font-semibold text-slate-900">
                    {hasActiveFilters
                      ? "No bookings match your current filters"
                      : "No bookings found for this train yet"}
                  </p>
                  <p className="mt-1 max-w-md text-xs text-slate-500">
                    {hasActiveFilters
                      ? "Try clearing the search term, status tab, or journey date filter."
                      : "Once passengers lock seats or complete payment for this train, their booking records will appear here."}
                  </p>
                  {hasActiveFilters ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleClearAllFilters}
                      className="mt-4 border-slate-200"
                    >
                      Reset Filters
                    </Button>
                  ) : null}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-slate-50/80 hover:bg-slate-50/80">
                        <TableHead className="pl-6 font-semibold text-slate-700">
                          Booking / PNR
                        </TableHead>
                        <TableHead className="font-semibold text-slate-700">
                          Booked By
                        </TableHead>
                        <TableHead className="font-semibold text-slate-700">
                          Journey & Segment
                        </TableHead>
                        <TableHead className="font-semibold text-slate-700">
                          Coach, Seats & Passengers
                        </TableHead>
                        <TableHead className="font-semibold text-slate-700">
                          Fare & Payment
                        </TableHead>
                        <TableHead className="pr-6 text-right font-semibold text-slate-700">
                          Status
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredBookings.map((booking) => {
                        const bookingMeta = BOOKING_STATUS_META[booking.status]
                        const paymentMeta =
                          PAYMENT_STATUS_META[booking.paymentStatus]
                        const classMeta = CLASS_DISPLAY_META[booking.classType]

                        return (
                          <TableRow
                            key={booking.bookingId}
                            className="align-top hover:bg-slate-50/60"
                          >
                            <TableCell className="py-4 pl-6">
                              <div className="space-y-1">
                                {booking.pnr ? (
                                  <Badge className="bg-emerald-800 font-mono text-xs text-white hover:bg-emerald-800">
                                    PNR {booking.pnr}
                                  </Badge>
                                ) : (
                                  <span className="inline-block rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-700">
                                    #{booking.bookingId.slice(-8).toUpperCase()}
                                  </span>
                                )}
                                <p className="text-[11px] text-slate-500">
                                  {formatBookedAt(booking.createdAt)}
                                </p>
                              </div>
                            </TableCell>

                            <TableCell className="py-4">
                              {booking.bookedBy ? (
                                <div className="space-y-1">
                                  <p className="text-sm font-semibold text-slate-900">
                                    {booking.bookedBy.name}
                                  </p>
                                  <p className="flex items-center gap-1 text-xs text-slate-600">
                                    <Mail
                                      aria-hidden="true"
                                      className="h-3 w-3 shrink-0 text-slate-400"
                                    />
                                    <span>{booking.bookedBy.email}</span>
                                  </p>
                                  {booking.bookedBy.phone ? (
                                    <p className="flex items-center gap-1 text-xs text-slate-600">
                                      <Phone
                                        aria-hidden="true"
                                        className="h-3 w-3 shrink-0 text-slate-400"
                                      />
                                      <span>{booking.bookedBy.phone}</span>
                                    </p>
                                  ) : null}
                                </div>
                              ) : (
                                <span className="text-xs text-slate-500">
                                  Account unavailable
                                </span>
                              )}
                            </TableCell>

                            <TableCell className="py-4">
                              <div className="space-y-1.5">
                                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                                  <Calendar
                                    aria-hidden="true"
                                    className="h-3.5 w-3.5 text-emerald-700"
                                  />
                                  <span>
                                    {formatJourneyDate(booking.journeyDate)}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                                  <span className="font-mono font-semibold text-slate-900">
                                    {booking.fromStation.code}
                                  </span>
                                  <ArrowRight
                                    aria-hidden="true"
                                    className="h-3 w-3 text-slate-400"
                                  />
                                  <span className="font-mono font-semibold text-slate-900">
                                    {booking.toStation.code}
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-500">
                                  {booking.fromStation.name} to{" "}
                                  {booking.toStation.name}
                                </p>
                              </div>
                            </TableCell>

                            <TableCell className="py-4">
                              <div className="space-y-1.5">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <Badge
                                    variant="outline"
                                    className={cn(
                                      "text-[11px]",
                                      classMeta.badgeClass
                                    )}
                                  >
                                    {classMeta.label}
                                  </Badge>
                                  <span className="text-xs font-medium text-slate-700">
                                    Coach {booking.coachName}
                                  </span>
                                </div>
                                <div className="flex flex-wrap gap-1">
                                  {booking.seatNumbers.map((seat) => (
                                    <Badge
                                      key={seat}
                                      variant="outline"
                                      className="border-slate-200 bg-slate-50 font-mono text-[11px] text-slate-800"
                                    >
                                      {seat}
                                    </Badge>
                                  ))}
                                </div>
                                <ul className="space-y-0.5 text-[11px] text-slate-600">
                                  {booking.passengers.map((passenger) => (
                                    <li
                                      key={`${passenger.coachName}-${passenger.seatNumber}`}
                                    >
                                      {passenger.name} ({passenger.seatNumber})
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            </TableCell>

                            <TableCell className="py-4">
                              <div className="space-y-1.5">
                                <p className="text-sm font-bold text-slate-900 tabular-nums">
                                  BDT{" "}
                                  {booking.fareBreakdown.totalFare.toLocaleString(
                                    "en-US"
                                  )}
                                </p>
                                <Badge
                                  variant="outline"
                                  className={cn(
                                    "text-[11px]",
                                    paymentMeta.badgeClass
                                  )}
                                >
                                  {paymentMeta.label}
                                </Badge>
                                {booking.paymentRef ? (
                                  <p className="font-mono text-[10px] text-slate-500">
                                    Ref: {booking.paymentRef}
                                  </p>
                                ) : null}
                              </div>
                            </TableCell>

                            <TableCell className="py-4 pr-6 text-right">
                              <Badge
                                variant="outline"
                                className={cn(
                                  "text-xs font-medium",
                                  bookingMeta.badgeClass
                                )}
                              >
                                {bookingMeta.label}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  )
}
