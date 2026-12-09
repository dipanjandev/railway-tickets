import type { TrainClassType } from "@/components/search/TrainResultCard"

// অ্যাডমিন ওভারভিউ API-এর সময়সীমা ফিল্টার অপশন (?days=7 | 30 অথবা সবসময়)
export type AdminOverviewPeriod = "all" | "30" | "7"

// GET /api/v1/admin/overview-stats এর KPI সারসংক্ষেপ
export interface AdminOverviewKpisDto {
  totalBookings: number
  confirmedBookings: number
  activeLocks: number
  cancelledBookings: number
  totalSeatsSold: number
  paidRevenue: number
  averageOrderValue: number
}

// ট্রেন ফ্লিট সক্রিয় ও নিষ্ক্রিয় সংখ্যা
export interface AdminFleetSummaryDto {
  totalTrains: number
  activeTrains: number
  inactiveTrains: number
}

// রোল অনুযায়ী ইউজার অ্যাকাউন্ট সংখ্যা
export interface AdminUserRoleSummaryDto {
  totalUsers: number
  passengerCount: number
  operatorCount: number
  adminCount: number
}

// শ্রেণিভিত্তিক বুকিং ও আয়ের হিসাব
export interface AdminClassBreakdownItemDto {
  classType: TrainClassType
  bookingsCount: number
  seatsBooked: number
  revenue: number
}

// সর্বাধিক আয়কারী ট্রেনের তালিকা আইটেম
export interface AdminTopTrainItemDto {
  trainId: string
  trainNumber: string
  trainName: string
  bookingsCount: number
  seatsBooked: number
  revenue: number
}

// যাত্রার তারিখ অনুযায়ী দৈনিক বুকিং ও আয়ের ধারা
export interface AdminDailyTrendItemDto {
  journeyDate: string
  bookingsCount: number
  seatsBooked: number
  revenue: number
}

// GET /api/v1/admin/overview-stats এর পূর্ণ রেসপন্স টাইপ
export interface AdminOverviewStatsDto {
  periodDays: number | null
  generatedAt: string
  kpis: AdminOverviewKpisDto
  fleet: AdminFleetSummaryDto
  users: AdminUserRoleSummaryDto
  byClass: AdminClassBreakdownItemDto[]
  topTrains: AdminTopTrainItemDto[]
  dailyTrend: AdminDailyTrendItemDto[]
}
