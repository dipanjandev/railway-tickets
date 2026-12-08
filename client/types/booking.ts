import type { TrainClassType } from "@/components/search/TrainResultCard"

export type SeatType = "WINDOW" | "AISLE" | "BERTH"
export type BookingStatus = "LOCKED" | "CONFIRMED" | "CANCELLED"
export type BookingPaymentStatus =
  | "UNPAID"
  | "PAID"
  | "FAILED"
  | "CANCELLED"
  | "REFUNDED"

// সার্ভারের POST /api/v1/bookings এন্ডপয়েন্টে পাঠানোর রিকোয়েস্ট পেলোড টাইপ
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

export interface BookingPassengerDto {
  name: string
  coachName: string
  classType: TrainClassType
  seatNumber: string
  seatType: SeatType
  baseFare: number
}

export interface BookingStationDto {
  id: string
  name: string
  code: string
  city: string
}

export interface BookingFareBreakdownDto {
  baseFarePerSeat: number
  serviceCharge: number
  vat: number
  totalFare: number
}

// ব্যাকএন্ড থেকে রিটার্ন আসা সেভ করা বুকিং রেসপন্স টাইপ (GET /api/v1/bookings/:id ও POST /api/v1/bookings)
export interface SavedBookingResponseDto {
  bookingId: string
  status: BookingStatus
  paymentStatus: BookingPaymentStatus
  lockExpiresAt: string | null
  expiresInSeconds: number
  scheduleId?: string | null
  trainId: string
  trainNumber: string
  trainName: string
  journeyDate: string
  fromStation: BookingStationDto
  toStation: BookingStationDto
  fromOrder: number
  toOrder: number
  coachName: string
  classType: TrainClassType
  seatNumbers: string[]
  seatCount: number
  passengers: BookingPassengerDto[]
  fareBreakdown: BookingFareBreakdownDto
  createdAt: string
  updatedAt: string
}

// লগইন করা যাত্রীর বুকিং তালিকার রেসপন্স টাইপ (GET /api/v1/bookings/my-bookings)
export interface MyBookingsResponseDto {
  bookings: SavedBookingResponseDto[]
}

// অপারেটর/অ্যাডমিনের ট্রেন-ভিত্তিক বুকিং তালিকার বুকিংকারীর সারসংক্ষেপ টাইপ
export interface TrainBookingCustomerDto {
  id: string
  name: string
  email: string
  phone: string | null
}

// অপারেটর/অ্যাডমিনের ট্রেন বুকিং তালিকার প্রতিটি আইটেম
export interface OperatorTrainBookingItemDto extends SavedBookingResponseDto {
  pnr: string | null
  paymentRef: string | null
  bookedBy: TrainBookingCustomerDto | null
}

// ট্রেন-ভিত্তিক বুকিংয়ের সামারি পরিসংখ্যান
export interface TrainBookingsSummaryDto {
  totalBookings: number
  confirmedCount: number
  lockedCount: number
  cancelledCount: number
  totalSeatsBooked: number
  paidRevenue: number
}

// GET /api/v1/bookings/train/:trainId এন্ডপয়েন্টের পূর্ণ রেসপন্স টাইপ
export interface TrainBookingsResponseDto {
  train: {
    id: string
    trainNumber: string
    name: string
  }
  summary: TrainBookingsSummaryDto
  bookings: OperatorTrainBookingItemDto[]
}

export const CLASS_DISPLAY_META: Record<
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

export const SEAT_TYPE_DISPLAY_META: Record<
  SeatType,
  { label: string; badgeClass: string }
> = {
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
