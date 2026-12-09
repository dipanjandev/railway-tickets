import type { ObjectId } from "mongodb";
import {
  bookingCollection,
  ensureBookingIndexes,
} from "../booking/booking.model.ts";
import { trainCollection, type ClassType } from "../train/train.model.ts";
import { userCollection, type UserRole } from "../user/user.model.ts";
import type { AdminOverviewQueryInput } from "./admin.validator.ts";

// MongoDB $facet অ্যাগ্রিগেশনের প্রতিটি শাখার অভ্যন্তরীণ টাইপ সংজ্ঞা
interface BookingKpiAggDoc {
  _id: null;
  totalBookings: number;
  confirmedBookings: number;
  activeLocks: number;
  cancelledBookings: number;
  paidBookingsCount: number;
  totalSeatsSold: number;
  paidRevenue: number;
}

interface BookingClassAggDoc {
  _id: ClassType;
  bookingsCount: number;
  seatsBooked: number;
  revenue: number;
}

interface TopTrainAggDoc {
  _id: ObjectId;
  trainNumber: string;
  trainName: string;
  bookingsCount: number;
  seatsBooked: number;
  revenue: number;
}

interface DailyTrendAggDoc {
  _id: string;
  bookingsCount: number;
  seatsBooked: number;
  revenue: number;
}

interface BookingOverviewFacetResult {
  kpis: BookingKpiAggDoc[];
  byClass: BookingClassAggDoc[];
  topTrains: TopTrainAggDoc[];
  dailyTrend: DailyTrendAggDoc[];
}

interface FleetGroupAggDoc {
  _id: boolean;
  count: number;
}

interface UserRoleGroupAggDoc {
  _id: UserRole | null;
  count: number;
}

// ক্লায়েন্টে পাঠানোর জন্য টাইপ-সেইফ অ্যাডমিন ওভারভিউ রেসপন্স DTO
export interface AdminOverviewKpisDTO {
  totalBookings: number;
  confirmedBookings: number;
  activeLocks: number;
  cancelledBookings: number;
  totalSeatsSold: number;
  paidRevenue: number;
  averageOrderValue: number;
}

export interface AdminFleetSummaryDTO {
  totalTrains: number;
  activeTrains: number;
  inactiveTrains: number;
}

export interface AdminUserRoleSummaryDTO {
  totalUsers: number;
  passengerCount: number;
  operatorCount: number;
  adminCount: number;
}

export interface AdminClassBreakdownItemDTO {
  classType: ClassType;
  bookingsCount: number;
  seatsBooked: number;
  revenue: number;
}

export interface AdminTopTrainItemDTO {
  trainId: string;
  trainNumber: string;
  trainName: string;
  bookingsCount: number;
  seatsBooked: number;
  revenue: number;
}

export interface AdminDailyTrendItemDTO {
  journeyDate: string;
  bookingsCount: number;
  seatsBooked: number;
  revenue: number;
}

export interface AdminOverviewStatsDTO {
  periodDays: number | null;
  generatedAt: string;
  kpis: AdminOverviewKpisDTO;
  fleet: AdminFleetSummaryDTO;
  users: AdminUserRoleSummaryDTO;
  byClass: AdminClassBreakdownItemDTO[];
  topTrains: AdminTopTrainItemDTO[];
  dailyTrend: AdminDailyTrendItemDTO[];
}

// ঐচ্ছিক days প্যারামিটার থেকে কাট-অফ তারিখ হিসাব করা হচ্ছে
function computeCreatedAfterDate(days: number | undefined, now: Date): Date | null {
  if (days === undefined) {
    return null;
  }

  const msPerDay = 24 * 60 * 60 * 1000;
  return new Date(now.getTime() - days * msPerDay);
}

// কাঁচা KPI অ্যাগ্রিগেশন ফলাফলকে নিরাপদ ডিফল্টসহ DTO-তে রূপান্তর করা হচ্ছে
function normalizeBookingKpis(raw: BookingKpiAggDoc | undefined): AdminOverviewKpisDTO {
  if (!raw) {
    return {
      totalBookings: 0,
      confirmedBookings: 0,
      activeLocks: 0,
      cancelledBookings: 0,
      totalSeatsSold: 0,
      paidRevenue: 0,
      averageOrderValue: 0,
    };
  }

  const paidRevenue = Number(raw.paidRevenue.toFixed(2));
  const averageOrderValue =
    raw.paidBookingsCount > 0
      ? Number((paidRevenue / raw.paidBookingsCount).toFixed(2))
      : 0;

  return {
    totalBookings: raw.totalBookings,
    confirmedBookings: raw.confirmedBookings,
    activeLocks: raw.activeLocks,
    cancelledBookings: raw.cancelledBookings,
    totalSeatsSold: raw.totalSeatsSold,
    paidRevenue,
    averageOrderValue,
  };
}

// ট্রেন বহরের সক্রিয় ও নিষ্ক্রিয় সংখ্যা একত্র করা হচ্ছে
function normalizeFleetSummary(groups: FleetGroupAggDoc[]): AdminFleetSummaryDTO {
  let activeTrains = 0;
  let inactiveTrains = 0;

  for (const item of groups) {
    if (item._id === true) {
      activeTrains += item.count;
    } else {
      inactiveTrains += item.count;
    }
  }

  return {
    totalTrains: activeTrains + inactiveTrains,
    activeTrains,
    inactiveTrains,
  };
}

// ইউজার কালেকশনের রোল-ভিত্তিক সংখ্যা একত্র করা হচ্ছে
function normalizeUserSummary(groups: UserRoleGroupAggDoc[]): AdminUserRoleSummaryDTO {
  let passengerCount = 0;
  let operatorCount = 0;
  let adminCount = 0;

  for (const item of groups) {
    if (item._id === "admin") {
      adminCount += item.count;
    } else if (item._id === "operator") {
      operatorCount += item.count;
    } else {
      passengerCount += item.count;
    }
  }

  return {
    totalUsers: passengerCount + operatorCount + adminCount,
    passengerCount,
    operatorCount,
    adminCount,
  };
}

/**
 * অ্যাডমিন ড্যাশবোর্ড ওভারভিউ পেজের জন্য মাঝারি আকারের MongoDB $facet অ্যাগ্রিগেশন ও
 * হালকা ফ্লিট/ইউজার কাউন্ট চালিয়ে সম্পূর্ণ সারসংক্ষেপ ফেরত দেয়।
 */
export async function getAdminOverviewStats(
  query: AdminOverviewQueryInput
): Promise<AdminOverviewStatsDTO> {
  await ensureBookingIndexes();

  const now = new Date();
  const createdAfter = computeCreatedAfterDate(query.days, now);

  // ১. মেয়াদোত্তীর্ণ LOCKED বুকিং বাদ দিয়ে ($match) এবং প্রয়োজনে সময়সীমা ফিল্টার বসিয়ে ৪ শাখায় ($facet) বিশ্লেষণ
  const bookingPipelinePromise = bookingCollection
    .aggregate<BookingOverviewFacetResult>([
      {
        $match: {
          ...(createdAfter ? { createdAt: { $gte: createdAfter } } : {}),
          $or: [
            { status: { $ne: "LOCKED" } },
            { lockExpiresAt: { $gt: now } },
          ],
        },
      },
      {
        $facet: {
          kpis: [
            {
              $group: {
                _id: null,
                totalBookings: { $sum: 1 },
                confirmedBookings: {
                  $sum: { $cond: [{ $eq: ["$status", "CONFIRMED"] }, 1, 0] },
                },
                activeLocks: {
                  $sum: { $cond: [{ $eq: ["$status", "LOCKED"] }, 1, 0] },
                },
                cancelledBookings: {
                  $sum: { $cond: [{ $eq: ["$status", "CANCELLED"] }, 1, 0] },
                },
                paidBookingsCount: {
                  $sum: { $cond: [{ $eq: ["$paymentStatus", "PAID"] }, 1, 0] },
                },
                totalSeatsSold: {
                  $sum: {
                    $cond: [{ $eq: ["$status", "CONFIRMED"] }, "$seatCount", 0],
                  },
                },
                paidRevenue: {
                  $sum: {
                    $cond: [
                      { $eq: ["$paymentStatus", "PAID"] },
                      "$fareBreakdown.totalFare",
                      0,
                    ],
                  },
                },
              },
            },
          ],
          byClass: [
            { $match: { status: "CONFIRMED" } },
            {
              $group: {
                _id: "$classType",
                bookingsCount: { $sum: 1 },
                seatsBooked: { $sum: "$seatCount" },
                revenue: { $sum: "$fareBreakdown.totalFare" },
              },
            },
            { $sort: { revenue: -1 } },
          ],
          topTrains: [
            { $match: { status: "CONFIRMED" } },
            {
              $group: {
                _id: "$trainId",
                trainNumber: { $first: "$trainNumber" },
                trainName: { $first: "$trainName" },
                bookingsCount: { $sum: 1 },
                seatsBooked: { $sum: "$seatCount" },
                revenue: { $sum: "$fareBreakdown.totalFare" },
              },
            },
            { $sort: { revenue: -1, bookingsCount: -1 } },
            { $limit: 5 },
          ],
          dailyTrend: [
            { $match: { status: "CONFIRMED" } },
            {
              $group: {
                _id: "$journeyDate",
                bookingsCount: { $sum: 1 },
                seatsBooked: { $sum: "$seatCount" },
                revenue: { $sum: "$fareBreakdown.totalFare" },
              },
            },
            { $sort: { _id: -1 } },
            { $limit: 7 },
          ],
        },
      },
    ])
    .toArray();

  // ২. ট্রেন বহর ও ইউজার রোলের হালকা সারসংক্ষেপ প্যারালালে সংগ্রহ করা হচ্ছে
  const fleetPipelinePromise = trainCollection
    .aggregate<FleetGroupAggDoc>([
      { $group: { _id: "$isActive", count: { $sum: 1 } } },
    ])
    .toArray();

  const userPipelinePromise = userCollection
    .aggregate<UserRoleGroupAggDoc>([
      { $group: { _id: "$role", count: { $sum: 1 } } },
    ])
    .toArray();

  const [facetResults, fleetGroups, userGroups] = await Promise.all([
    bookingPipelinePromise,
    fleetPipelinePromise,
    userPipelinePromise,
  ]);

  const facet = facetResults[0];

  return {
    periodDays: query.days ?? null,
    generatedAt: now.toISOString(),
    kpis: normalizeBookingKpis(facet?.kpis[0]),
    fleet: normalizeFleetSummary(fleetGroups),
    users: normalizeUserSummary(userGroups),
    byClass: (facet?.byClass ?? []).map((item) => ({
      classType: item._id,
      bookingsCount: item.bookingsCount,
      seatsBooked: item.seatsBooked,
      revenue: Number(item.revenue.toFixed(2)),
    })),
    topTrains: (facet?.topTrains ?? []).map((item) => ({
      trainId: item._id.toHexString(),
      trainNumber: item.trainNumber,
      trainName: item.trainName,
      bookingsCount: item.bookingsCount,
      seatsBooked: item.seatsBooked,
      revenue: Number(item.revenue.toFixed(2)),
    })),
    dailyTrend: (facet?.dailyTrend ?? []).map((item) => ({
      journeyDate: item._id,
      bookingsCount: item.bookingsCount,
      seatsBooked: item.seatsBooked,
      revenue: Number(item.revenue.toFixed(2)),
    })),
  };
}
