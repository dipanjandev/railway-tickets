"use client"

import type {
  TrainClassType,
  TrainFareRuleDto,
} from "@/components/search/TrainResultCard"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { toast } from "@/components/ui/toast"
import { ApiClientError, apiFetch } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import {
  AlertCircle,
  Armchair,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  Lock,
  MapPin,
  Minus,
  Plus,
  RefreshCw,
  Route,
  ShieldCheck,
  Ticket,
  TrainFront,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react"
import Link from "next/link"
import { type FormEvent, useEffect, useMemo, useRef, useState } from "react"

export type SeatType = "WINDOW" | "AISLE" | "BERTH"

export interface StationSummaryDto {
  _id: string
  name: string
  code: string
  city: string
}

export interface PopulatedRouteStopDto {
  stationId: string
  stopOrder: number
  arrivalTimeOffsetMins: number | null
  departureTimeOffsetMins: number | null
  distanceFromOrigin: number
  station: StationSummaryDto | null
}

export interface TrainSeatDto {
  seatNumber: string
  row: number
  col: number
  seatType: SeatType
}

export interface DetailedCoachDto {
  coachName: string
  classType: TrainClassType
  totalSeats: number
  seats: TrainSeatDto[]
}

export interface TrainDetailDto {
  _id: string
  trainNumber: string
  name: string
  isActive: boolean
  routeStops: PopulatedRouteStopDto[]
  coaches: DetailedCoachDto[]
  fareConfig: Record<TrainClassType, TrainFareRuleDto>
}

interface TrainDetailFetchState {
  trainId: string
  nonce: number
  train: TrainDetailDto | null
  error: string | null
}

export interface TrainDetailClientProps {
  trainId: string
  currentUserId: string
  returnTo: string
  searchContext: {
    from: string
    to: string
    date?: string
    seatClass: string
  }
}

export interface CreateBookingPayload {
  trainId: string
  journeyDate: string
  fromStationId: string
  toStationId: string
  passengers: Array<{
    name: string
    coachName: string
    seatNumber: string
  }>
}

export interface SavedBookingResponseDto {
  bookingId: string
  status: "LOCKED" | "CONFIRMED" | "CANCELLED"
  paymentStatus: "UNPAID" | "PAID" | "FAILED" | "CANCELLED" | "REFUNDED"
  lockExpiresAt: string | null
  expiresInSeconds: number
  trainId: string
  trainNumber: string
  trainName: string
  journeyDate: string
  fromStation: {
    id: string
    name: string
    code: string
    city: string
  }
  toStation: {
    id: string
    name: string
    code: string
    city: string
  }
  fromOrder: number
  toOrder: number
  coachName: string
  classType: TrainClassType
  seatNumbers: string[]
  seatCount: number
  passengers: Array<{
    name: string
    coachName: string
    classType: TrainClassType
    seatNumber: string
    seatType: SeatType
    baseFare: number
  }>
  fareBreakdown: {
    baseFarePerSeat: number
    serviceCharge: number
    vat: number
    totalFare: number
  }
  createdAt: string
  updatedAt: string
}

export interface SelectedSeatInfo {
  coachName: string
  classType: TrainClassType
  seatNumber: string
  seatType: SeatType
}

export interface PassengerFormEntry {
  id: string
  name: string
  seat: SelectedSeatInfo | null
}

// docs/RULES.md Section 2.3 অনুযায়ী প্রতি বুকিংয়ে সর্বোচ্চ ৪টি সিট অনুমোদিত
const MAX_PASSENGERS_PER_BOOKING = 4

const CLASS_ORDER: readonly TrainClassType[] = [
  "SHOVON_CHAIR",
  "SNIGDHA",
  "AC_B",
]

const CLASS_META: Record<
  TrainClassType,
  { label: string; description: string; badgeClass: string }
> = {
  SHOVON_CHAIR: {
    label: "Shovon Chair",
    description: "Standard Non-AC Chair Coach",
    badgeClass: "bg-slate-100 text-slate-800",
  },
  SNIGDHA: {
    label: "Snigdha",
    description: "AC Chair Coach",
    badgeClass: "bg-sky-50 text-sky-800 border border-sky-200",
  },
  AC_B: {
    label: "AC Berth",
    description: "AC Sleeper Berth Coach",
    badgeClass: "bg-emerald-50 text-emerald-800 border border-emerald-200",
  },
}

const SEAT_TYPE_META: Record<SeatType, { label: string; badgeClass: string }> =
  {
    WINDOW: {
      label: "Window",
      badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-800",
    },
    AISLE: {
      label: "Aisle",
      badgeClass: "border-slate-200 bg-white text-slate-700",
    },
    BERTH: {
      label: "Berth",
      badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
    },
  }

// মিনিট অফসেটকে পাঠযোগ্য সময় ফরম্যাটে (যেমন 2h 36m) রূপান্তর করা হচ্ছে
function formatOffsetMinutes(minutes: number | null): string {
  if (minutes === null) {
    return "—"
  }
  if (minutes === 0) {
    return "Origin (+0m)"
  }
  const hrs = Math.floor(minutes / 60)
  const mins = minutes % 60
  if (hrs === 0) {
    return `+${mins}m`
  }
  if (mins === 0) {
    return `+${hrs}h`
  }
  return `+${hrs}h ${mins}m`
}

// দুটি সময়ের ব্যবধান (মিনিটে) বের করে পাঠযোগ্য স্ট্রিং রিটার্ন করে
function formatDurationMinutes(totalMinutes: number | null): string {
  if (totalMinutes === null || totalMinutes < 0) {
    return "—"
  }
  const hrs = Math.floor(totalMinutes / 60)
  const mins = totalMinutes % 60
  if (hrs === 0) {
    return `${mins} min`
  }
  if (mins === 0) {
    return `${hrs} hr`
  }
  return `${hrs} hr ${mins} min`
}

// স্টেশনের নাম/কোড দিয়ে রুটের মধ্যে স্টপ অর্ডার খুঁজে বের করার হেল্পার
function findMatchingStopOrder(
  stops: PopulatedRouteStopDto[],
  query: string
): number | null {
  const normalized = query.trim().toLowerCase()
  if (!normalized) {
    return null
  }
  const match = stops.find((stop) => {
    const code = stop.station?.code.toLowerCase() ?? ""
    const name = stop.station?.name.toLowerCase() ?? ""
    const city = stop.station?.city.toLowerCase() ?? ""
    return (
      code === normalized ||
      name.includes(normalized) ||
      city.includes(normalized)
    )
  })
  return match ? match.stopOrder : null
}

function getStopLabel(stop: PopulatedRouteStopDto): string {
  if (!stop.station) {
    return `Stop #${stop.stopOrder}`
  }
  return `${stop.station.name} (${stop.station.code})`
}

// docs/RULES.md Section 2.3 অনুযায়ী সেগমেন্ট দূরত্ব ও ক্লাস রেট থেকে সিটপ্রতি মূল ভাড়া হিসাব করা হচ্ছে
function calculateBaseFarePerSeat(
  fareConfig: Record<TrainClassType, TrainFareRuleDto> | undefined,
  classType: TrainClassType,
  segmentDistanceKm: number
): number | null {
  const fareRule = fareConfig?.[classType]
  if (!fareRule) {
    return null
  }
  return Math.max(
    fareRule.minimumFare,
    Math.round(segmentDistanceKm * fareRule.ratePerKm)
  )
}

function getSeatKey(coachName: string, seatNumber: string): string {
  return `${coachName}::${seatNumber}`
}

// ডিফল্ট যাত্রার তারিখ (YYYY-MM-DD) তৈরির হেল্পার
function getTodayIsoDate(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

// ডোমেইন রুলস (docs/RULES.md) অনুযায়ী ট্রেন ডিটেইলস পেজ: রুট টাইমলাইন, সেগমেন্ট ভাড়া ক্যালকুলেটর ও কোচ সিট লেআউট
export function TrainDetailClient({
  trainId,
  currentUserId,
  returnTo,
  searchContext,
}: Readonly<TrainDetailClientProps>) {
  const [fetchState, setFetchState] = useState<TrainDetailFetchState | null>(
    null
  )
  const [reloadNonce, setReloadNonce] = useState<number>(0)
  const [selectedFromOrder, setSelectedFromOrder] = useState<number | null>(
    null
  )
  const [selectedToOrder, setSelectedToOrder] = useState<number | null>(null)
  const [selectedJourneyDate, setSelectedJourneyDate] = useState<string>(
    () => searchContext.date ?? getTodayIsoDate()
  )
  const [selectedCoachName, setSelectedCoachName] = useState<string | null>(
    null
  )
  const [passengers, setPassengers] = useState<PassengerFormEntry[]>([])
  const [isSubmittingBooking, setIsSubmittingBooking] = useState<boolean>(false)
  const [savedBooking, setSavedBooking] =
    useState<SavedBookingResponseDto | null>(null)
  const [bookingError, setBookingError] = useState<string | null>(null)
  const nextPassengerSeqRef = useRef<number>(0)

  useEffect(() => {
    let isMounted = true

    apiFetch<TrainDetailDto>(`/trains/${encodeURIComponent(trainId)}`)
      .then((data) => {
        if (!isMounted) {
          return
        }
        setFetchState({
          trainId,
          nonce: reloadNonce,
          train: data,
          error: null,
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
              : "Failed to load train details."
        setFetchState({
          trainId,
          nonce: reloadNonce,
          train: null,
          error: message,
        })
        toast.add({
          title: "Train Details Error",
          description: message,
          type: "error",
        })
      })

    return () => {
      isMounted = false
    }
  }, [trainId, reloadNonce])

  const isReady =
    fetchState?.trainId === trainId && fetchState.nonce === reloadNonce
  const isLoading = !isReady
  const errorMessage = isReady ? fetchState.error : null
  const train = isReady ? fetchState.train : null

  const sortedStops = useMemo(() => {
    if (!train) {
      return []
    }
    return [...train.routeStops].sort((a, b) => a.stopOrder - b.stopOrder)
  }, [train])

  // সার্চ কুয়েরি অনুযায়ী ডিফল্ট সেগমেন্ট (fromOrder < toOrder) নির্ধারণ করা হচ্ছে
  const defaultOrders = useMemo(() => {
    if (sortedStops.length < 2) {
      const singleOrder = sortedStops[0]?.stopOrder ?? 1
      return { fromOrder: singleOrder, toOrder: singleOrder }
    }
    const firstOrder = sortedStops[0].stopOrder
    const lastOrder = sortedStops[sortedStops.length - 1].stopOrder

    const matchedFrom = findMatchingStopOrder(sortedStops, searchContext.from)
    const matchedTo = findMatchingStopOrder(sortedStops, searchContext.to)

    let fromOrder = matchedFrom ?? firstOrder
    let toOrder = matchedTo ?? lastOrder

    if (fromOrder >= toOrder) {
      fromOrder = firstOrder
      toOrder = lastOrder
    }

    return { fromOrder, toOrder }
  }, [sortedStops, searchContext.from, searchContext.to])

  const activeFromOrder = selectedFromOrder ?? defaultOrders.fromOrder
  const activeToOrder =
    selectedToOrder !== null && selectedToOrder > activeFromOrder
      ? selectedToOrder
      : defaultOrders.toOrder > activeFromOrder
        ? defaultOrders.toOrder
        : (sortedStops.find((stop) => stop.stopOrder > activeFromOrder)
            ?.stopOrder ?? activeFromOrder)

  const fromStop =
    sortedStops.find((stop) => stop.stopOrder === activeFromOrder) ?? null
  const toStop =
    sortedStops.find((stop) => stop.stopOrder === activeToOrder) ?? null

  // docs/RULES.md Section 2.3: segmentDistance = abs(toStation.distanceFromOrigin - fromStation.distanceFromOrigin)
  const segmentDistanceKm =
    fromStop && toStop
      ? Math.abs(toStop.distanceFromOrigin - fromStop.distanceFromOrigin)
      : 0

  const segmentDurationMins =
    fromStop &&
    toStop &&
    toStop.arrivalTimeOffsetMins !== null &&
    fromStop.departureTimeOffsetMins !== null
      ? toStop.arrivalTimeOffsetMins - fromStop.departureTimeOffsetMins
      : null

  const totalSeats = useMemo(
    () =>
      (train?.coaches ?? []).reduce((sum, coach) => sum + coach.totalSeats, 0),
    [train]
  )

  const activeCoach = useMemo(() => {
    if (!train || train.coaches.length === 0) {
      return null
    }
    return (
      train.coaches.find((coach) => coach.coachName === selectedCoachName) ??
      train.coaches[0]
    )
  }, [train, selectedCoachName])

  // নির্বাচিত কোচের সিটগুলো সারি (row) ও কলাম (col) অনুযায়ী সাজানো হচ্ছে
  const coachSeatRows = useMemo(() => {
    if (!activeCoach || activeCoach.seats.length === 0) {
      return []
    }
    const rowMap = new Map<number, TrainSeatDto[]>()
    for (const seat of activeCoach.seats) {
      const existingRow = rowMap.get(seat.row) ?? []
      existingRow.push(seat)
      rowMap.set(seat.row, existingRow)
    }

    return Array.from(rowMap.entries())
      .sort(([rowA], [rowB]) => rowA - rowB)
      .map(([rowNumber, seats]) => ({
        rowNumber,
        seats: [...seats].sort((a, b) => a.col - b.col),
      }))
  }, [activeCoach])

  // সিলেক্ট করা সিটগুলোর কী-সেট ও বগি অনুযায়ী সংখ্যা হিসাব করা হচ্ছে
  const selectedSeatKeySet = useMemo(() => {
    const keys = new Set<string>()
    for (const passenger of passengers) {
      if (passenger.seat) {
        keys.add(
          getSeatKey(passenger.seat.coachName, passenger.seat.seatNumber)
        )
      }
    }
    return keys
  }, [passengers])

  const selectedCountByCoach = useMemo(() => {
    const counts = new Map<string, number>()
    for (const passenger of passengers) {
      if (passenger.seat) {
        counts.set(
          passenger.seat.coachName,
          (counts.get(passenger.seat.coachName) ?? 0) + 1
        )
      }
    }
    return counts
  }, [passengers])

  const assignedSeatCount = selectedSeatKeySet.size

  const estimatedTotalFare = useMemo(() => {
    if (!train) {
      return 0
    }
    return passengers.reduce((total, passenger) => {
      if (!passenger.seat) {
        return total
      }
      const seatFare =
        calculateBaseFarePerSeat(
          train.fareConfig,
          passenger.seat.classType,
          segmentDistanceKm
        ) ?? 0
      return total + seatFare
    }, 0)
  }, [passengers, segmentDistanceKm, train])

  function createNextPassengerId(): string {
    nextPassengerSeqRef.current += 1
    return `passenger-${nextPassengerSeqRef.current}`
  }

  function handleFromOrderChange(nextFromOrder: number): void {
    setSavedBooking(null)
    setBookingError(null)
    setSelectedFromOrder(nextFromOrder)
    if (activeToOrder <= nextFromOrder) {
      const nextValidTo = sortedStops.find(
        (stop) => stop.stopOrder > nextFromOrder
      )
      setSelectedToOrder(nextValidTo ? nextValidTo.stopOrder : nextFromOrder)
    }
  }

  // আগে সিট সিলেক্ট করলে পাশের যাত্রী তালিকা এক এক করে বাড়বে বা সিট অ্যাসাইন হবে
  function handleToggleSeat(coach: DetailedCoachDto, seat: TrainSeatDto): void {
    const targetKey = getSeatKey(coach.coachName, seat.seatNumber)
    const isAlreadySelected = selectedSeatKeySet.has(targetKey)
    setSavedBooking(null)
    setBookingError(null)

    if (isAlreadySelected) {
      setPassengers((prev) =>
        prev.flatMap((entry) => {
          if (
            entry.seat &&
            getSeatKey(entry.seat.coachName, entry.seat.seatNumber) ===
              targetKey
          ) {
            // নাম খালি থাকলে সারিটিও বাদ দিই, আর নাম লেখা থাকলে সিট আনঅ্যাসাইন রাখি
            return entry.name.trim() === "" ? [] : [{ ...entry, seat: null }]
          }
          return [entry]
        })
      )
      return
    }

    const seatInfo: SelectedSeatInfo = {
      coachName: coach.coachName,
      classType: coach.classType,
      seatNumber: seat.seatNumber,
      seatType: seat.seatType,
    }

    const firstUnassignedIndex = passengers.findIndex(
      (entry) => entry.seat === null
    )

    if (firstUnassignedIndex !== -1) {
      setPassengers((prev) =>
        prev.map((entry, index) =>
          index === firstUnassignedIndex ? { ...entry, seat: seatInfo } : entry
        )
      )
      return
    }

    if (passengers.length >= MAX_PASSENGERS_PER_BOOKING) {
      toast.add({
        title: "Maximum Seat Limit Reached",
        description: `You can select at most ${MAX_PASSENGERS_PER_BOOKING} seats per booking.`,
        type: "warning",
      })
      return
    }

    const newPassengerId = createNextPassengerId()
    setPassengers((prev) => [
      ...prev,
      { id: newPassengerId, name: "", seat: seatInfo },
    ])
  }

  // এক এক করে যাত্রী/টিকিটের সংখ্যা বাড়ানোর হ্যান্ডলার (সর্বোচ্চ ৪ জন)
  function handleIncreasePassengerCount(): void {
    setSavedBooking(null)
    setBookingError(null)
    if (passengers.length >= MAX_PASSENGERS_PER_BOOKING) {
      toast.add({
        title: "Maximum Passenger Limit",
        description: `At most ${MAX_PASSENGERS_PER_BOOKING} passengers are allowed per booking.`,
        type: "warning",
      })
      return
    }
    const newPassengerId = createNextPassengerId()
    setPassengers((prev) => [
      ...prev,
      { id: newPassengerId, name: "", seat: null },
    ])
  }

  // এক এক করে যাত্রী/টিকিটের সংখ্যা কমানোর হ্যান্ডলার
  function handleDecreasePassengerCount(): void {
    setSavedBooking(null)
    setBookingError(null)
    setPassengers((prev) => (prev.length > 0 ? prev.slice(0, -1) : prev))
  }

  function handleRemovePassenger(passengerId: string): void {
    setSavedBooking(null)
    setBookingError(null)
    setPassengers((prev) => prev.filter((entry) => entry.id !== passengerId))
  }

  function handlePassengerNameChange(passengerId: string, name: string): void {
    setSavedBooking(null)
    setBookingError(null)
    setPassengers((prev) =>
      prev.map((entry) =>
        entry.id === passengerId ? { ...entry, name } : entry
      )
    )
  }

  // বুকিং বাটনের ইভেন্ট হ্যান্ডলার — যাত্রী ও সিটের তথ্য ডাটাবেজে আনপেইড অবস্থায় সেভ করে Booking ID রিটার্ন নেয়
  async function handleBookingAction(
    event: FormEvent<HTMLFormElement>
  ): Promise<void> {
    event.preventDefault()
    if (isSubmittingBooking) {
      return
    }

    setBookingError(null)

    if (!train || !fromStop || !toStop || fromStop.stopOrder >= toStop.stopOrder) {
      toast.add({
        title: "Invalid Route Segment",
        description: "Please select valid boarding and destination stations.",
        type: "warning",
      })
      return
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(selectedJourneyDate)) {
      toast.add({
        title: "Journey Date Required",
        description: "Please select a valid journey date (YYYY-MM-DD).",
        type: "warning",
      })
      return
    }

    if (passengers.length === 0) {
      toast.add({
        title: "No Seats or Passengers Selected",
        description:
          "Please select at least 1 seat from the coach layout or add a passenger.",
        type: "warning",
      })
      return
    }

    if (passengers.length > MAX_PASSENGERS_PER_BOOKING) {
      toast.add({
        title: "Seat Limit Exceeded",
        description: `You can book up to ${MAX_PASSENGERS_PER_BOOKING} tickets at once.`,
        type: "error",
      })
      return
    }

    const unassignedIndex = passengers.findIndex((entry) => entry.seat === null)
    if (unassignedIndex !== -1) {
      toast.add({
        title: "Seat Selection Needed",
        description: `Please click a seat on the coach layout for Passenger ${unassignedIndex + 1}.`,
        type: "warning",
      })
      return
    }

    const unnamedIndex = passengers.findIndex(
      (entry) => entry.name.trim().length < 2
    )
    if (unnamedIndex !== -1) {
      toast.add({
        title: "Passenger Name Required",
        description: `Please enter the name for Passenger ${unnamedIndex + 1} (minimum 2 characters).`,
        type: "warning",
      })
      return
    }

    const payload: CreateBookingPayload = {
      trainId: train._id,
      journeyDate: selectedJourneyDate,
      fromStationId: fromStop.stationId,
      toStationId: toStop.stationId,
      passengers: passengers.map((entry) => ({
        name: entry.name.trim(),
        coachName: entry.seat!.coachName,
        seatNumber: entry.seat!.seatNumber,
      })),
    }

    setIsSubmittingBooking(true)
    try {
      const createdBooking = await apiFetch<SavedBookingResponseDto>(
        "/bookings",
        {
          method: "POST",
          headers: {
            "x-user-id": currentUserId,
          },
          body: JSON.stringify(payload),
        }
      )

      setSavedBooking(createdBooking)
      toast.add({
        title: "Booking Saved (Unpaid)",
        description: `Booking ID: ${createdBooking.bookingId} • Total ৳${createdBooking.fareBreakdown.totalFare}`,
        type: "success",
      })
    } catch (error: unknown) {
      const message =
        error instanceof ApiClientError
          ? error.message
          : error instanceof Error
            ? error.message
            : "Failed to save booking information."
      setBookingError(message)
      toast.add({
        title: "Could Not Save Booking",
        description: message,
        type: "error",
      })
    } finally {
      setIsSubmittingBooking(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* উপরের নেভিগেশন বার: ঠিক আগের সার্চ পেজে ফিরে যাওয়ার বাটন */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={returnTo}
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
          )}
        >
          <ArrowLeft aria-hidden="true" className="mr-1.5 h-4 w-4" />
          Back to Search Results
        </Link>

        {searchContext.from ||
        searchContext.to ||
        searchContext.date ||
        searchContext.seatClass !== "ALL" ? (
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span className="font-medium text-slate-500">Search context:</span>
            {searchContext.from || searchContext.to ? (
              <Badge
                variant="secondary"
                className="bg-emerald-50 text-emerald-800"
              >
                {searchContext.from || "Any"} → {searchContext.to || "Any"}
              </Badge>
            ) : null}
            {searchContext.date ? (
              <Badge variant="outline" className="border-slate-200 bg-white">
                {searchContext.date}
              </Badge>
            ) : null}
            {searchContext.seatClass !== "ALL" ? (
              <Badge variant="outline" className="border-slate-200 bg-white">
                {searchContext.seatClass}
              </Badge>
            ) : null}
          </div>
        ) : null}
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <Card className="border-slate-200 bg-white">
            <CardHeader>
              <Skeleton className="h-7 w-64" />
              <Skeleton className="mt-2 h-4 w-96" />
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-3">
              <Skeleton className="h-24 rounded-xl" />
              <Skeleton className="h-24 rounded-xl" />
              <Skeleton className="h-24 rounded-xl" />
            </CardContent>
          </Card>
        </div>
      ) : null}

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
                  Unable to load train details
                </p>
                <p className="mt-0.5 text-xs text-red-700">{errorMessage}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setReloadNonce((prev) => prev + 1)}
                className="border-red-300 bg-white text-red-700 hover:bg-red-50"
              >
                <RefreshCw aria-hidden="true" className="mr-1.5 h-3.5 w-3.5" />
                Try Again
              </Button>
              <Link
                href={returnTo}
                className={cn(
                  buttonVariants({ variant: "default", size: "sm" }),
                  "bg-slate-900 text-white hover:bg-slate-800"
                )}
              >
                Return to Search
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {!isLoading && !errorMessage && train ? (
        <>
          {/* ১. ট্রেনের মূল তথ্য ও সারসংক্ষেপ হেডার */}
          <Card className="border-emerald-200/80 bg-white shadow-sm">
            <CardContent className="space-y-5 p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm">
                    <TrainFront aria-hidden="true" className="h-7 w-7" />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                        {train.name}
                      </h1>
                      <Badge
                        variant="outline"
                        className="border-slate-200 bg-slate-50 font-mono text-xs text-slate-700"
                      >
                        #{train.trainNumber}
                      </Badge>
                      <Badge
                        variant="secondary"
                        className={
                          train.isActive
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-100 text-slate-600"
                        }
                      >
                        {train.isActive ? "ACTIVE" : "INACTIVE"}
                      </Badge>
                    </div>
                    <p className="text-sm text-slate-600">
                      {sortedStops.length >= 2
                        ? `${getStopLabel(sortedStops[0])} → ${getStopLabel(sortedStops[sortedStops.length - 1])}`
                        : "Route information"}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 sm:justify-end">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-center">
                    <p className="text-[11px] font-medium tracking-wider text-slate-500 uppercase">
                      Total Stops
                    </p>
                    <p className="text-base font-bold text-slate-900 tabular-nums">
                      {sortedStops.length}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-center">
                    <p className="text-[11px] font-medium tracking-wider text-slate-500 uppercase">
                      Coaches / Seats
                    </p>
                    <p className="text-base font-bold text-slate-900 tabular-nums">
                      {train.coaches.length} / {totalSeats}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-center">
                    <p className="text-[11px] font-medium tracking-wider text-slate-500 uppercase">
                      Full Distance
                    </p>
                    <p className="text-base font-bold text-slate-900 tabular-nums">
                      {sortedStops[sortedStops.length - 1]
                        ?.distanceFromOrigin ?? 0}{" "}
                      km
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* ২. সেগমেন্ট অনুযায়ী ডায়নামিক ভাড়া ক্যালকুলেটর (docs/RULES.md Section 2.1 & 2.3) */}
          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader className="pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2 text-lg text-slate-900">
                    <Ticket
                      aria-hidden="true"
                      className="h-5 w-5 text-emerald-600"
                    />
                    Segment Fare &amp; Class Overview
                  </CardTitle>
                  <CardDescription className="mt-1 text-xs text-slate-500">
                    Select boarding and destination stops to view distance-based
                    fares per class (computed via server formula).
                  </CardDescription>
                </div>
                {fromStop && toStop ? (
                  <div className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800">
                    <span>{segmentDistanceKm} km</span>
                    {segmentDurationMins !== null ? (
                      <>
                        <span>•</span>
                        <span>
                          {formatDurationMinutes(segmentDurationMins)}
                        </span>
                      </>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </CardHeader>

            <CardContent className="space-y-5">
              {sortedStops.length >= 2 ? (
                <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-[1fr_auto_1fr_0.9fr] sm:items-end">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="segment-from-stop"
                      className="block text-xs font-medium text-slate-700"
                    >
                      From Stop (Boarding)
                    </label>
                    <select
                      id="segment-from-stop"
                      value={activeFromOrder}
                      onChange={(event) =>
                        handleFromOrderChange(Number(event.target.value))
                      }
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                    >
                      {sortedStops.slice(0, -1).map((stop) => (
                        <option key={stop.stopOrder} value={stop.stopOrder}>
                          #{stop.stopOrder} — {getStopLabel(stop)} (
                          {stop.distanceFromOrigin} km)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="hidden h-10 items-center justify-center sm:flex">
                    <ArrowRight
                      aria-hidden="true"
                      className="h-4 w-4 text-slate-400"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="segment-to-stop"
                      className="block text-xs font-medium text-slate-700"
                    >
                      To Stop (Destination)
                    </label>
                    <select
                      id="segment-to-stop"
                      value={activeToOrder}
                      onChange={(event) => {
                        setSavedBooking(null)
                        setBookingError(null)
                        setSelectedToOrder(Number(event.target.value))
                      }}
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                    >
                      {sortedStops
                        .filter((stop) => stop.stopOrder > activeFromOrder)
                        .map((stop) => (
                          <option key={stop.stopOrder} value={stop.stopOrder}>
                            #{stop.stopOrder} — {getStopLabel(stop)} (
                            {stop.distanceFromOrigin} km)
                          </option>
                        ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="segment-journey-date"
                      className="flex items-center gap-1 text-xs font-medium text-slate-700"
                    >
                      <Calendar
                        aria-hidden="true"
                        className="h-3.5 w-3.5 text-emerald-600"
                      />
                      Journey Date
                    </label>
                    <input
                      id="segment-journey-date"
                      type="date"
                      value={selectedJourneyDate}
                      onChange={(event) => {
                        setSavedBooking(null)
                        setBookingError(null)
                        setSelectedJourneyDate(event.target.value)
                      }}
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                </div>
              ) : null}

              <div className="grid gap-3 md:grid-cols-3">
                {CLASS_ORDER.map((classType) => {
                  const classCoaches = train.coaches.filter(
                    (coach) => coach.classType === classType
                  )
                  const classSeats = classCoaches.reduce(
                    (sum, coach) => sum + coach.totalSeats,
                    0
                  )
                  const fareRule = train.fareConfig?.[classType]
                  // ডোমেইন ফর্মুলা: baseFarePerSeat = max(minimumFare, segmentDistance * ratePerKm)
                  const baseFarePerSeat = calculateBaseFarePerSeat(
                    train.fareConfig,
                    classType,
                    segmentDistanceKm
                  )
                  const meta = CLASS_META[classType]
                  const isHighlightedClass =
                    searchContext.seatClass === classType

                  return (
                    <div
                      key={classType}
                      className={cn(
                        "flex flex-col justify-between rounded-xl border p-4 transition-colors",
                        classCoaches.length === 0
                          ? "border-slate-200 bg-slate-50/50 opacity-65"
                          : isHighlightedClass
                            ? "border-emerald-500 bg-emerald-50/40 ring-1 ring-emerald-500/20"
                            : "border-slate-200 bg-white"
                      )}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <Badge
                            variant="secondary"
                            className={meta.badgeClass}
                          >
                            {meta.label}
                          </Badge>
                          <span className="text-xs font-medium text-slate-500">
                            {classCoaches.length} coaches
                          </span>
                        </div>
                        <p className="text-xs text-slate-500">
                          {meta.description}
                        </p>
                      </div>

                      <div className="mt-4 border-t border-slate-100 pt-3">
                        {classCoaches.length > 0 && baseFarePerSeat !== null ? (
                          <div className="flex items-end justify-between gap-2">
                            <div>
                              <p className="text-2xl font-bold text-slate-900 tabular-nums">
                                ৳{baseFarePerSeat}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                ৳{fareRule.ratePerKm}/km • Min ৳
                                {fareRule.minimumFare}
                              </p>
                            </div>
                            <span className="text-xs font-semibold text-emerald-700">
                              {classSeats} seats
                            </span>
                          </div>
                        ) : (
                          <p className="text-xs font-medium text-slate-500">
                            No coach available in this class
                          </p>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </CardContent>
          </Card>

          {/* ৩. সিট সিলেকশন (বামে) ও এক এক করে যাত্রী তথ্য ফর্ম (ডান পাশে) */}
          <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
            <Card className="border-slate-200 bg-white shadow-sm lg:col-span-7">
              <CardHeader className="pb-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-lg text-slate-900">
                      <Armchair
                        aria-hidden="true"
                        className="h-5 w-5 text-emerald-600"
                      />
                      Coach &amp; Seat Selection
                    </CardTitle>
                    <CardDescription className="mt-1 text-xs text-slate-500">
                      First select up to {MAX_PASSENGERS_PER_BOOKING} seats from
                      a coach. Passenger rows will expand one by one beside this
                      map.
                    </CardDescription>
                  </div>
                  <Badge
                    variant="secondary"
                    className={cn(
                      "font-mono text-xs",
                      assignedSeatCount > 0
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-100 text-slate-600"
                    )}
                  >
                    Selected: {assignedSeatCount} / {MAX_PASSENGERS_PER_BOOKING}
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="space-y-5">
                {train.coaches.length > 0 ? (
                  <>
                    <div className="flex flex-wrap gap-2">
                      {train.coaches.map((coach) => {
                        const isCoachActive =
                          activeCoach?.coachName === coach.coachName
                        const coachSelectedCount =
                          selectedCountByCoach.get(coach.coachName) ?? 0
                        return (
                          <Button
                            key={coach.coachName}
                            type="button"
                            size="sm"
                            variant={isCoachActive ? "default" : "outline"}
                            onClick={() =>
                              setSelectedCoachName(coach.coachName)
                            }
                            className={
                              isCoachActive
                                ? "bg-emerald-600 text-white hover:bg-emerald-700"
                                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                            }
                          >
                            {coach.coachName}
                            <span className="ml-1.5 text-[11px] opacity-85">
                              ({CLASS_META[coach.classType].label} •{" "}
                              {coach.totalSeats})
                            </span>
                            {coachSelectedCount > 0 ? (
                              <span
                                className={cn(
                                  "ml-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold",
                                  isCoachActive
                                    ? "bg-white text-emerald-700"
                                    : "bg-emerald-600 text-white"
                                )}
                              >
                                {coachSelectedCount}
                              </span>
                            ) : null}
                          </Button>
                        )
                      })}
                    </div>

                    {activeCoach ? (
                      <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900">
                              Coach {activeCoach.coachName}
                            </span>
                            <Badge
                              variant="secondary"
                              className={
                                CLASS_META[activeCoach.classType].badgeClass
                              }
                            >
                              {CLASS_META[activeCoach.classType].label}
                            </Badge>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-600 bg-emerald-600 px-2 py-0.5 font-medium text-white">
                              <Check aria-hidden="true" className="h-3 w-3" />
                              Selected
                            </span>
                            {(["WINDOW", "AISLE", "BERTH"] as const).map(
                              (seatType) => (
                                <span
                                  key={seatType}
                                  className={cn(
                                    "rounded-md border px-2 py-0.5 font-medium",
                                    SEAT_TYPE_META[seatType].badgeClass
                                  )}
                                >
                                  {SEAT_TYPE_META[seatType].label}
                                </span>
                              )
                            )}
                          </div>
                        </div>

                        {coachSeatRows.length > 0 ? (
                          <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
                            {coachSeatRows.map((rowGroup) => (
                              <div
                                key={rowGroup.rowNumber}
                                className="flex items-center gap-2"
                              >
                                <span className="w-8 shrink-0 text-right font-mono text-[11px] text-slate-400">
                                  R{rowGroup.rowNumber}
                                </span>
                                <div className="grid flex-1 grid-cols-4 gap-2">
                                  {rowGroup.seats.map((seat) => {
                                    const isSeatSelected =
                                      selectedSeatKeySet.has(
                                        getSeatKey(
                                          activeCoach.coachName,
                                          seat.seatNumber
                                        )
                                      )
                                    return (
                                      <button
                                        key={seat.seatNumber}
                                        type="button"
                                        aria-pressed={isSeatSelected}
                                        onClick={() =>
                                          handleToggleSeat(activeCoach, seat)
                                        }
                                        title={`${seat.seatNumber} • ${SEAT_TYPE_META[seat.seatType].label} (${isSeatSelected ? "Click to deselect" : "Click to select"})`}
                                        className={cn(
                                          "relative flex cursor-pointer flex-col items-center justify-center rounded-lg border px-2 py-2 text-center transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600",
                                          isSeatSelected
                                            ? "border-emerald-700 bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-500/25"
                                            : cn(
                                                SEAT_TYPE_META[seat.seatType]
                                                  .badgeClass,
                                                "hover:border-emerald-400 hover:shadow-xs"
                                              )
                                        )}
                                      >
                                        <span className="flex items-center gap-1 font-mono text-xs font-semibold">
                                          {isSeatSelected ? (
                                            <Check
                                              aria-hidden="true"
                                              className="h-3 w-3 shrink-0"
                                            />
                                          ) : null}
                                          {seat.seatNumber}
                                        </span>
                                        <span
                                          className={cn(
                                            "text-[10px]",
                                            isSeatSelected
                                              ? "text-emerald-50"
                                              : "opacity-80"
                                          )}
                                        >
                                          {SEAT_TYPE_META[seat.seatType].label}
                                        </span>
                                      </button>
                                    )
                                  })}
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-slate-500">
                            Coach configured with {activeCoach.totalSeats} total
                            seats.
                          </p>
                        )}
                      </div>
                    ) : null}
                  </>
                ) : (
                  <p className="text-sm text-slate-500">
                    No coaches configured for this train yet.
                  </p>
                )}
              </CardContent>
            </Card>

            {/* ডান পাশে যাত্রীর সংখ্যা নির্ধারণ ও নাম লেখার সেকশন (ইভেন্ট হ্যান্ডলারসহ, কোনো API কল ছাড়াই) */}
            <Card className="border-emerald-200/80 bg-white shadow-sm lg:col-span-5">
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-2 text-lg text-slate-900">
                  <Users
                    aria-hidden="true"
                    className="h-5 w-5 text-emerald-600"
                  />
                  Passenger Information
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Choose passenger count one by one (max{" "}
                  {MAX_PASSENGERS_PER_BOOKING}) or pick seats on the left, then
                  enter each passenger&apos;s name.
                </CardDescription>
              </CardHeader>

              <CardContent>
                <form onSubmit={handleBookingAction} className="space-y-4">
                  {/* টিকিট / যাত্রীর সংখ্যা এক এক করে বাড়ানো-কমানোর স্টেপার */}
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5">
                    <div>
                      <p className="text-xs font-semibold text-slate-800">
                        Number of Tickets
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {assignedSeatCount} of {passengers.length} seat(s)
                        assigned
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        aria-label="Decrease passenger count"
                        disabled={passengers.length === 0}
                        onClick={handleDecreasePassengerCount}
                        className="border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                      >
                        <Minus aria-hidden="true" className="h-3.5 w-3.5" />
                      </Button>
                      <span className="min-w-10 text-center font-mono text-sm font-bold text-slate-900 tabular-nums">
                        {passengers.length} / {MAX_PASSENGERS_PER_BOOKING}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        aria-label="Increase passenger count"
                        disabled={
                          passengers.length >= MAX_PASSENGERS_PER_BOOKING
                        }
                        onClick={handleIncreasePassengerCount}
                        className="border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                      >
                        <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>

                  {/* এক এক করে যোগ হওয়া যাত্রীর নাম ও সিট ইনফরমেশন */}
                  {passengers.length === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed border-slate-300 bg-slate-50/50 px-4 py-8 text-center">
                      <UserPlus
                        aria-hidden="true"
                        className="h-7 w-7 text-slate-400"
                      />
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-slate-700">
                          No seats or passengers added yet
                        </p>
                        <p className="text-xs text-slate-500">
                          Click any seat in the Coach Layout first, or press{" "}
                          <span className="font-semibold text-emerald-700">
                            +
                          </span>{" "}
                          above to add passengers one by one.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {passengers.map((passenger, index) => {
                        const seatFare = passenger.seat
                          ? calculateBaseFarePerSeat(
                              train.fareConfig,
                              passenger.seat.classType,
                              segmentDistanceKm
                            )
                          : null

                        return (
                          <div
                            key={passenger.id}
                            className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge
                                  variant="secondary"
                                  className="bg-slate-900 text-white"
                                >
                                  Passenger {index + 1}
                                </Badge>
                                {passenger.seat ? (
                                  <Badge
                                    variant="secondary"
                                    className="bg-emerald-100 font-mono text-emerald-800"
                                  >
                                    {passenger.seat.seatNumber} • Coach{" "}
                                    {passenger.seat.coachName}
                                    {seatFare !== null ? ` • ৳${seatFare}` : ""}
                                  </Badge>
                                ) : (
                                  <Badge
                                    variant="outline"
                                    className="border-amber-300 bg-amber-50 text-amber-800"
                                  >
                                    Pick a seat on the left
                                  </Badge>
                                )}
                              </div>

                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                aria-label={`Remove passenger ${index + 1}`}
                                onClick={() =>
                                  handleRemovePassenger(passenger.id)
                                }
                                className="text-slate-400 hover:bg-red-50 hover:text-red-600"
                              >
                                <Trash2
                                  aria-hidden="true"
                                  className="h-3.5 w-3.5"
                                />
                              </Button>
                            </div>

                            <div className="space-y-1.5">
                              <Label
                                htmlFor={`passenger-name-${passenger.id}`}
                                className="text-xs text-slate-700"
                              >
                                Passenger Full Name
                              </Label>
                              <Input
                                id={`passenger-name-${passenger.id}`}
                                type="text"
                                value={passenger.name}
                                maxLength={80}
                                onChange={(event) =>
                                  handlePassengerNameChange(
                                    passenger.id,
                                    event.target.value
                                  )
                                }
                                placeholder={`Enter Passenger ${index + 1} name`}
                                className="h-9 border-slate-300 bg-white text-sm text-slate-900"
                              />
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}

                  {/* ভাড়ার সংক্ষিপ্ত হিসাব এবং বুকিং সেভ অ্যাকশন বাটন */}
                  <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    <div className="flex items-center justify-between text-xs text-slate-600">
                      <span>Selected Segment &amp; Date</span>
                      <span className="font-medium text-slate-900">
                        {fromStop && toStop
                          ? `${fromStop.station?.code ?? `#${fromStop.stopOrder}`} → ${toStop.station?.code ?? `#${toStop.stopOrder}`}`
                          : "—"}{" "}
                        • {selectedJourneyDate}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-sm font-semibold text-slate-900">
                      <span>Estimated Fare ({assignedSeatCount} seats)</span>
                      <span className="font-mono text-base text-emerald-700 tabular-nums">
                        ৳{estimatedTotalFare}
                      </span>
                    </div>

                    <Button
                      type="submit"
                      size="lg"
                      disabled={isSubmittingBooking}
                      className="w-full cursor-pointer bg-emerald-600 font-semibold text-white hover:bg-emerald-700"
                    >
                      {isSubmittingBooking ? (
                        <>
                          <Loader2
                            aria-hidden="true"
                            className="mr-2 h-4 w-4 animate-spin"
                          />
                          Saving Booking...
                        </>
                      ) : (
                        <>
                          <Ticket aria-hidden="true" className="mr-2 h-4 w-4" />
                          Save Booking &amp; Lock Seats ({passengers.length})
                        </>
                      )}
                    </Button>

                    {bookingError ? (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
                      >
                        <AlertCircle
                          aria-hidden="true"
                          className="mt-0.5 h-3.5 w-3.5 shrink-0"
                        />
                        <span>{bookingError}</span>
                      </div>
                    ) : null}

                    {savedBooking ? (
                      <div
                        role="status"
                        className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800">
                            <CheckCircle2
                              aria-hidden="true"
                              className="h-4 w-4 text-emerald-600"
                            />
                            Booking Saved
                          </span>
                          <div className="flex items-center gap-1.5">
                            <Badge
                              variant="outline"
                              className="border-amber-300 bg-amber-100 text-[10px] font-semibold text-amber-900"
                            >
                              {savedBooking.paymentStatus}
                            </Badge>
                            <Badge
                              variant="outline"
                              className="border-emerald-300 bg-white text-[10px] font-semibold text-emerald-800"
                            >
                              {savedBooking.status}
                            </Badge>
                          </div>
                        </div>

                        <div className="rounded-md border border-emerald-200/80 bg-white px-2.5 py-1.5 font-mono text-[11px] text-slate-800">
                          Booking ID:{" "}
                          <span className="font-bold text-emerald-700 select-all">
                            {savedBooking.bookingId}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-emerald-800">
                          <span>
                            Seats: {savedBooking.seatNumbers.join(", ")}
                          </span>
                          <span className="font-semibold">
                            Total: ৳{savedBooking.fareBreakdown.totalFare} (incl.
                            ৳{savedBooking.fareBreakdown.serviceCharge} service
                            charge)
                          </span>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </form>
              </CardContent>
            </Card>
          </div>

          {/* ৪. রুট টাইমলাইন ও RailSheba বুকিং ডোমেইন রুলস */}
          <div className="grid gap-6 lg:grid-cols-5">
            <Card className="border-slate-200 bg-white shadow-sm lg:col-span-3">
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-2 text-lg text-slate-900">
                  <Route
                    aria-hidden="true"
                    className="h-5 w-5 text-emerald-600"
                  />
                  Route &amp; Stop Sequence
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Stations ordered by StopOrder with distance and offset times.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ol className="relative space-y-4 border-l-2 border-slate-200 pl-5">
                  {sortedStops.map((stop) => {
                    const isInsideSegment =
                      stop.stopOrder >= activeFromOrder &&
                      stop.stopOrder <= activeToOrder
                    const isEndpoint =
                      stop.stopOrder === activeFromOrder ||
                      stop.stopOrder === activeToOrder

                    return (
                      <li key={stop.stopOrder} className="relative">
                        <span
                          className={cn(
                            "absolute top-1 -left-6.75 flex h-3.5 w-3.5 items-center justify-center rounded-full ring-4 ring-white",
                            isEndpoint
                              ? "bg-emerald-600"
                              : isInsideSegment
                                ? "bg-emerald-400"
                                : "bg-slate-300"
                          )}
                        />
                        <div
                          className={cn(
                            "rounded-xl border p-3 transition-colors",
                            isEndpoint
                              ? "border-emerald-300 bg-emerald-50/50"
                              : isInsideSegment
                                ? "border-emerald-100 bg-emerald-50/20"
                                : "border-slate-200 bg-slate-50/40"
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Badge
                                variant="outline"
                                className="border-slate-200 bg-white font-mono text-[11px]"
                              >
                                Stop {stop.stopOrder}
                              </Badge>
                              <span className="text-sm font-semibold text-slate-900">
                                {stop.station?.name ?? "Unknown Station"}
                              </span>
                              {stop.station?.code ? (
                                <span className="font-mono text-xs text-slate-500">
                                  ({stop.station.code})
                                </span>
                              ) : null}
                            </div>
                            <span className="text-xs font-medium text-slate-600 tabular-nums">
                              {stop.distanceFromOrigin} km
                            </span>
                          </div>

                          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                            <span className="inline-flex items-center gap-1">
                              <Clock
                                aria-hidden="true"
                                className="h-3.5 w-3.5 text-slate-400"
                              />
                              Arr:{" "}
                              {formatOffsetMinutes(stop.arrivalTimeOffsetMins)}
                            </span>
                            <span>
                              Dep:{" "}
                              {formatOffsetMinutes(
                                stop.departureTimeOffsetMins
                              )}
                            </span>
                            {stop.station?.city ? (
                              <span className="inline-flex items-center gap-1">
                                <MapPin
                                  aria-hidden="true"
                                  className="h-3.5 w-3.5 text-slate-400"
                                />
                                {stop.station.city}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ol>
              </CardContent>
            </Card>

            {/* ডোমেইন রুলস (docs/RULES.md): সেগমেন্ট রুল, ৫ মিনিট লক, সর্বোচ্চ ৪ সিট */}
            <Card className="border-slate-200 bg-white shadow-sm lg:col-span-2">
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-2 text-lg text-slate-900">
                  <ShieldCheck
                    aria-hidden="true"
                    className="h-5 w-5 text-emerald-600"
                  />
                  RailSheba Booking Rules
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Core reservation and concurrency safeguards.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <ul className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
                  <li className="flex items-start gap-2">
                    <Info
                      aria-hidden="true"
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600"
                    />
                    <span>
                      <strong>Segment Availability:</strong> Seats are locked
                      and booked only for your selected route segment (
                      <code className="rounded bg-white px-1 py-0.5 font-mono text-[11px]">
                        fromOrder &lt; toOrder
                      </code>
                      ). Non-overlapping segments remain open.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Lock
                      aria-hidden="true"
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600"
                    />
                    <span>
                      <strong>5-Minute Seat Lock &amp; 4-Seat Limit:</strong>{" "}
                      Selected seats stay{" "}
                      <code className="font-mono">LOCKED</code> for 5 minutes
                      during checkout (up to {MAX_PASSENGERS_PER_BOOKING} seats
                      per passenger per schedule), and fares are always verified
                      server-side.
                    </span>
                  </li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  )
}
