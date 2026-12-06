"use client"

import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { toast } from "@/components/ui/toast"
import { ApiClientError, API_BASE_URL, apiFetch } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import {
  CLASS_DISPLAY_META,
  SEAT_TYPE_DISPLAY_META,
  type SavedBookingResponseDto,
} from "@/types/booking"
import {
  AlertCircle,
  Armchair,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Clock,
  CreditCard,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  Ticket,
  TrainFront,
  UserCheck,
  Users,
} from "lucide-react"
import Link from "next/link"
import { useEffect, useState } from "react"

export interface PaymentReviewClientProps {
  bookingId: string
  currentUserId: string
  currentUserName: string
  currentUserEmail: string
}

interface BookingFetchState {
  bookingId: string
  nonce: number
  booking: SavedBookingResponseDto | null
  error: string | null
  errorCode: string | null
}

interface PaymentInitResponse {
  success?: boolean
  url?: string
  message?: string
}

// Pay Now ক্লিক করলে POST /api/v1/payments/init এন্ডপয়েন্টে পাঠানো বুকিং ডাটার টাইপ
interface PaymentInitRequestPayload {
  bookingId: string
  userId: string
  customerName: string
  customerEmail: string
  trainId: string
  trainNumber: string
  trainName: string
  journeyDate: string
  fromStation: SavedBookingResponseDto["fromStation"]
  toStation: SavedBookingResponseDto["toStation"]
  coachName: string
  classType: SavedBookingResponseDto["classType"]
  seatNumbers: string[]
  seatCount: number
  passengers: Array<{
    name: string
    coachName: string
    seatNumber: string
    seatType: SavedBookingResponseDto["passengers"][number]["seatType"]
  }>
}

function formatCountdown(totalSeconds: number): string {
  const safeSeconds = Math.max(0, totalSeconds)
  const mins = Math.floor(safeSeconds / 60)
  const secs = safeSeconds % 60
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`
}

// পেমেন্ট পেজ ক্লায়েন্ট কম্পোনেন্ট: সংরক্ষিত বুকিংয়ের বিস্তারিত রিভিউ ও Pay Now অ্যাকশন দেখায়
export function PaymentReviewClient({
  bookingId,
  currentUserId,
  currentUserName,
  currentUserEmail,
}: Readonly<PaymentReviewClientProps>) {
  const [fetchState, setFetchState] = useState<BookingFetchState | null>(null)
  const [reloadNonce, setReloadNonce] = useState<number>(0)
  const [countdownState, setCountdownState] = useState<{
    expiresAtIso: string
    seconds: number
  } | null>(null)
  const [isInitiatingPayment, setIsInitiatingPayment] = useState<boolean>(false)

  useEffect(() => {
    let isMounted = true

    apiFetch<SavedBookingResponseDto>(
      `/bookings/${encodeURIComponent(bookingId)}`,
      {
        headers: {
          "x-user-id": currentUserId,
        },
      }
    )
      .then((data) => {
        if (!isMounted) {
          return
        }
        setFetchState({
          bookingId,
          nonce: reloadNonce,
          booking: data,
          error: null,
          errorCode: null,
        })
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
              : "Failed to load booking details."
        const errorCode =
          error instanceof ApiClientError ? error.code : "REQUEST_FAILED"

        setFetchState({
          bookingId,
          nonce: reloadNonce,
          booking: null,
          error: message,
          errorCode,
        })
        toast.add({
          title: "Booking Review Error",
          description: message,
          type: "error",
        })
      })

    return () => {
      isMounted = false
    }
  }, [bookingId, currentUserId, reloadNonce])

  const isReady =
    fetchState?.bookingId === bookingId && fetchState.nonce === reloadNonce
  const isLoading = !isReady
  const errorMessage = isReady ? fetchState.error : null
  const booking = isReady ? fetchState.booking : null

  const lockExpiresAtIso = booking?.lockExpiresAt ?? null
  const bookingStatus = booking?.status ?? null

  // ৫ মিনিটের সিট লক টাইমার প্রতি সেকেন্ডে আপডেট করা হচ্ছে
  useEffect(() => {
    if (bookingStatus !== "LOCKED" || !lockExpiresAtIso) {
      return
    }

    const expiresAtMs = new Date(lockExpiresAtIso).getTime()
    const timerId = window.setInterval(() => {
      const next = Math.max(0, Math.floor((expiresAtMs - Date.now()) / 1000))
      setCountdownState({ expiresAtIso: lockExpiresAtIso, seconds: next })
    }, 1000)

    return () => {
      window.clearInterval(timerId)
    }
  }, [bookingStatus, lockExpiresAtIso])

  const remainingSeconds =
    booking?.status === "LOCKED" && lockExpiresAtIso
      ? countdownState?.expiresAtIso === lockExpiresAtIso
        ? countdownState.seconds
        : booking.expiresInSeconds
      : null

  const isLockExpired =
    booking?.status === "LOCKED" &&
    remainingSeconds !== null &&
    remainingSeconds <= 0

  const isPayable =
    Boolean(booking) &&
    booking?.paymentStatus === "UNPAID" &&
    booking?.status === "LOCKED" &&
    !isLockExpired

  const totalBaseFare = booking
    ? booking.passengers.reduce((sum, passenger) => sum + passenger.baseFare, 0)
    : 0

  // Pay Now ক্লিক করলে বুকিংয়ের তথ্যসহ POST /payments/init কল করে SSLCommerz পেমেন্ট গেটওয়েতে পাঠানো হচ্ছে
  async function handlePayNowClick(): Promise<void> {
    if (!booking || isInitiatingPayment) {
      return
    }

    if (isLockExpired) {
      toast.add({
        title: "Seat Hold Expired",
        description:
          "Your 5-minute seat lock has expired. Please select your seats again.",
        type: "warning",
      })
      return
    }

    if (!isPayable) {
      toast.add({
        title: "Payment Not Available",
        description: `This booking currently has status ${booking.status} (${booking.paymentStatus}).`,
        type: "warning",
      })
      return
    }

    setIsInitiatingPayment(true)

    try {
      const paymentInitPayload: PaymentInitRequestPayload = {
        bookingId: booking.bookingId,
        userId: currentUserId,
        customerName: currentUserName,
        customerEmail: currentUserEmail,
        trainId: booking.trainId,
        trainNumber: booking.trainNumber,
        trainName: booking.trainName,
        journeyDate: booking.journeyDate,
        fromStation: booking.fromStation,
        toStation: booking.toStation,
        coachName: booking.coachName,
        classType: booking.classType,
        seatNumbers: booking.seatNumbers,
        seatCount: booking.seatCount,
        passengers: booking.passengers.map((passenger) => ({
          name: passenger.name,
          coachName: passenger.coachName,
          seatNumber: passenger.seatNumber,
          seatType: passenger.seatType,
        })),
      }

      const response = await fetch(`${API_BASE_URL}/payments/init`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(paymentInitPayload),
      })

      const data = (await response
        .json()
        .catch(() => null)) as PaymentInitResponse | null

      if (!response.ok || !data?.url) {
        throw new Error(
          data?.message ??
            `Payment gateway URL was not returned (status ${response.status}).`
        )
      }

      toast.add({
        title: "Redirecting to Payment Gateway",
        description: "Opening SSLCommerz checkout page...",
        type: "info",
      })

      window.location.assign(data.url)
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to initiate payment. Please try again."

      toast.add({
        title: "Payment Initiation Failed",
        description: message,
        type: "error",
      })
      setIsInitiatingPayment(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* উপরের নেভিগেশন বার */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={
            booking
              ? `/trains/${encodeURIComponent(booking.trainId)}`
              : "/traininfo"
          }
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
          )}
        >
          <ArrowLeft aria-hidden="true" className="mr-1.5 h-4 w-4" />
          {booking ? "Back to Train Details" : "Browse Trains"}
        </Link>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <UserCheck aria-hidden="true" className="h-4 w-4 text-emerald-600" />
          <span>
            Booked by <strong className="text-slate-800">{currentUserName}</strong>{" "}
            ({currentUserEmail})
          </span>
        </div>
      </div>

      {/* লোডিং স্কেলেটন */}
      {isLoading ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <Skeleton className="h-36 rounded-2xl" />
            <Skeleton className="h-56 rounded-2xl" />
          </div>
          <div className="lg:col-span-5">
            <Skeleton className="h-72 rounded-2xl" />
          </div>
        </div>
      ) : null}

      {/* এরর বা লক মেয়াদোত্তীর্ণ স্টেট */}
      {!isLoading && errorMessage ? (
        <Card className="border-red-200 bg-red-50/70">
          <CardContent className="flex flex-col gap-4 py-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertCircle
                aria-hidden="true"
                className="mt-0.5 h-5 w-5 shrink-0 text-red-600"
              />
              <div>
                <p className="text-sm font-semibold text-red-900">
                  Unable to Load Booking for Payment
                </p>
                <p className="mt-0.5 text-xs text-red-700">{errorMessage}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setReloadNonce((prev) => prev + 1)}
                className="border-red-300 bg-white text-red-700 hover:bg-red-50"
              >
                <RefreshCw aria-hidden="true" className="mr-1.5 h-3.5 w-3.5" />
                Retry
              </Button>
              <Link
                href="/traininfo"
                className={cn(
                  buttonVariants({ variant: "default", size: "sm" }),
                  "bg-slate-900 text-white hover:bg-slate-800"
                )}
              >
                Find Trains
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* সংরক্ষিত বুকিংয়ের সম্পূর্ণ রিভিউ ও Pay Now সেকশন */}
      {!isLoading && !errorMessage && booking ? (
        <>
          {/* ১. বুকিং স্ট্যাটাস ও ৫ মিনিটের লক টাইমার হেডার */}
          <Card className="border-emerald-200/80 bg-white shadow-sm">
            <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                    Review Booking &amp; Complete Payment
                  </h1>
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-xs font-semibold",
                      booking.paymentStatus === "UNPAID"
                        ? "border-amber-300 bg-amber-50 text-amber-800"
                        : "border-emerald-300 bg-emerald-50 text-emerald-800"
                    )}
                  >
                    {booking.paymentStatus}
                  </Badge>
                  <Badge
                    variant="secondary"
                    className="bg-slate-100 text-xs font-semibold text-slate-700"
                  >
                    {booking.status}
                  </Badge>
                </div>
                <p className="text-xs text-slate-500">
                  Booking Reference ID:{" "}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono font-semibold text-slate-900 select-all">
                    {booking.bookingId}
                  </code>
                </p>
              </div>

              {booking.status === "LOCKED" && booking.lockExpiresAt ? (
                <div
                  className={cn(
                    "flex items-center gap-3 rounded-xl border px-4 py-2.5",
                    isLockExpired
                      ? "border-red-300 bg-red-50 text-red-800"
                      : remainingSeconds !== null && remainingSeconds < 60
                        ? "border-amber-300 bg-amber-50 text-amber-900"
                        : "border-emerald-200 bg-emerald-50 text-emerald-900"
                  )}
                >
                  <Clock aria-hidden="true" className="h-5 w-5 shrink-0" />
                  <div>
                    <p className="text-[11px] font-medium tracking-wider uppercase opacity-80">
                      Seat Lock Hold
                    </p>
                    <p className="font-mono text-lg font-bold tabular-nums">
                      {isLockExpired
                        ? "Expired"
                        : remainingSeconds !== null
                          ? formatCountdown(remainingSeconds)
                          : formatCountdown(booking.expiresInSeconds)}
                    </p>
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
            {/* বাম কলাম: ট্রেন/সেগমেন্ট ও যাত্রীদের তালিকা */}
            <div className="space-y-6 lg:col-span-7">
              {/* ২. ট্রেন ও রুট সেগমেন্টের তথ্য */}
              <Card className="border-slate-200 bg-white shadow-sm">
                <CardHeader className="pb-4">
                  <CardTitle className="flex items-center gap-2 text-lg text-slate-900">
                    <TrainFront
                      aria-hidden="true"
                      className="h-5 w-5 text-emerald-600"
                    />
                    Journey Summary
                  </CardTitle>
                  <CardDescription className="text-xs text-slate-500">
                    Verify your train, journey date, and boarding/destination
                    stations.
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-base font-bold text-slate-900">
                          {booking.trainName}
                        </p>
                        <Badge
                          variant="outline"
                          className="border-slate-200 bg-white font-mono text-xs text-slate-700"
                        >
                          #{booking.trainNumber}
                        </Badge>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <Calendar
                            aria-hidden="true"
                            className="h-3.5 w-3.5 text-emerald-600"
                          />
                          {booking.journeyDate}
                        </span>
                        <span>•</span>
                        <span>Coach {booking.coachName}</span>
                      </div>
                    </div>

                    <Badge
                      variant="secondary"
                      className={CLASS_DISPLAY_META[booking.classType].badgeClass}
                    >
                      {CLASS_DISPLAY_META[booking.classType].label}
                    </Badge>
                  </div>

                  <div className="grid items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-[1fr_auto_1fr]">
                    <div>
                      <p className="text-[11px] font-medium tracking-wider text-slate-500 uppercase">
                        From (Stop #{booking.fromOrder})
                      </p>
                      <p className="mt-0.5 text-sm font-bold text-slate-900">
                        {booking.fromStation.name} ({booking.fromStation.code})
                      </p>
                      <p className="text-xs text-slate-500">
                        {booking.fromStation.city}
                      </p>
                    </div>

                    <div className="flex justify-center">
                      <ArrowRight
                        aria-hidden="true"
                        className="h-4 w-4 text-emerald-600"
                      />
                    </div>

                    <div className="sm:text-right">
                      <p className="text-[11px] font-medium tracking-wider text-slate-500 uppercase">
                        To (Stop #{booking.toOrder})
                      </p>
                      <p className="mt-0.5 text-sm font-bold text-slate-900">
                        {booking.toStation.name} ({booking.toStation.code})
                      </p>
                      <p className="text-xs text-slate-500">
                        {booking.toStation.city}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* ৩. যাত্রী ও বরাদ্দকৃত সিটের তালিকা */}
              <Card className="border-slate-200 bg-white shadow-sm">
                <CardHeader className="pb-4">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="flex items-center gap-2 text-lg text-slate-900">
                      <Users
                        aria-hidden="true"
                        className="h-5 w-5 text-emerald-600"
                      />
                      Passengers &amp; Seats
                    </CardTitle>
                    <Badge
                      variant="secondary"
                      className="bg-emerald-100 font-mono text-xs text-emerald-800"
                    >
                      {booking.seatCount}{" "}
                      {booking.seatCount === 1 ? "Ticket" : "Tickets"}
                    </Badge>
                  </div>
                  <CardDescription className="text-xs text-slate-500">
                    Each passenger and seat reserved under this unpaid booking.
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-3">
                  {booking.passengers.map((passenger, index) => (
                    <div
                      key={`${passenger.coachName}::${passenger.seatNumber}`}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge
                            variant="secondary"
                            className="bg-slate-900 text-xs text-white"
                          >
                            #{index + 1}
                          </Badge>
                          <p className="text-sm font-semibold text-slate-900">
                            {passenger.name}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1 font-mono font-semibold text-emerald-800">
                            <Armchair
                              aria-hidden="true"
                              className="h-3.5 w-3.5 text-emerald-600"
                            />
                            {passenger.seatNumber} • Coach {passenger.coachName}
                          </span>
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-[10px]",
                              SEAT_TYPE_DISPLAY_META[passenger.seatType]
                                .badgeClass
                            )}
                          >
                            {SEAT_TYPE_DISPLAY_META[passenger.seatType].label}
                          </Badge>
                          <Badge
                            variant="secondary"
                            className={cn(
                              "text-[10px]",
                              CLASS_DISPLAY_META[passenger.classType].badgeClass
                            )}
                          >
                            {CLASS_DISPLAY_META[passenger.classType].label}
                          </Badge>
                        </div>
                      </div>

                      <div className="text-right">
                        <p className="text-[11px] text-slate-500">Seat Fare</p>
                        <p className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                          ৳{passenger.baseFare}
                        </p>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>

            {/* ডান কলাম: সার্ভার-ক্যালকুলেটেড ভাড়া ও Pay Now বাটন */}
            <Card className="border-emerald-200/80 bg-white shadow-sm lg:sticky lg:top-24 lg:col-span-5">
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-2 text-lg text-slate-900">
                  <Ticket
                    aria-hidden="true"
                    className="h-5 w-5 text-emerald-600"
                  />
                  Fare Summary &amp; Checkout
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  All amounts below are verified server-side from official coach
                  rates and segment distance.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
                  <div className="flex items-center justify-between text-slate-600">
                    <span>
                      Ticket Base Fare ({booking.seatCount}{" "}
                      {booking.seatCount === 1 ? "seat" : "seats"})
                    </span>
                    <span className="font-mono font-medium text-slate-900 tabular-nums">
                      ৳{totalBaseFare}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-slate-600">
                    <span>Service Charge</span>
                    <span className="font-mono font-medium text-slate-900 tabular-nums">
                      ৳{booking.fareBreakdown.serviceCharge}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-slate-600">
                    <span>VAT</span>
                    <span className="font-mono font-medium text-slate-900 tabular-nums">
                      ৳{booking.fareBreakdown.vat}
                    </span>
                  </div>

                  <Separator className="my-1" />

                  <div className="flex items-center justify-between text-base font-bold text-slate-900">
                    <span>Total Payable</span>
                    <span className="font-mono text-xl text-emerald-700 tabular-nums">
                      ৳{booking.fareBreakdown.totalFare}
                    </span>
                  </div>
                </div>

                {isLockExpired ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700"
                  >
                    <AlertCircle
                      aria-hidden="true"
                      className="mt-0.5 h-4 w-4 shrink-0"
                    />
                    <div>
                      <p className="font-semibold">5-Minute Seat Hold Expired</p>
                      <p className="mt-0.5">
                        Please return to the train details page to select seats
                        and create a fresh booking.
                      </p>
                    </div>
                  </div>
                ) : null}

                <Button
                  type="button"
                  size="lg"
                  disabled={!isPayable || isInitiatingPayment}
                  onClick={() => {
                    void handlePayNowClick()
                  }}
                  className="w-full cursor-pointer bg-emerald-600 font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isInitiatingPayment ? (
                    <>
                      <Loader2
                        aria-hidden="true"
                        className="mr-2 h-4 w-4 animate-spin"
                      />
                      Initiating Payment...
                    </>
                  ) : (
                    <>
                      <CreditCard aria-hidden="true" className="mr-2 h-4 w-4" />
                      Pay Now (৳{booking.fareBreakdown.totalFare})
                    </>
                  )}
                </Button>

                <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-[11px] text-slate-500">
                  <Lock
                    aria-hidden="true"
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600"
                  />
                  <span>
                    Seats{" "}
                    <strong className="text-slate-700">
                      {booking.seatNumbers.join(", ")}
                    </strong>{" "}
                    are temporarily held as <code className="font-mono">LOCKED</code>{" "}
                    (<code className="font-mono">UNPAID</code>) for 5 minutes
                    until payment completes.
                  </span>
                </div>

                <div className="flex items-center gap-2 text-[11px] text-slate-500">
                  <ShieldCheck
                    aria-hidden="true"
                    className="h-3.5 w-3.5 shrink-0 text-emerald-600"
                  />
                  <span>
                    Zero client fare trust — total verified on RailSheba server.
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  )
}
