import type { Interactions } from "@google/genai";
import { ObjectId, type WithId } from "mongodb";
import { z } from "zod";
import { db } from "../../config/db.ts";
import {
  calculateBookingFareBreakdown,
  calculateSegmentDistanceKm,
} from "../../utils/fare-calculator.ts";
import { hasSegmentOverlap } from "../../utils/segment-overlap.ts";
import { bookingCollection } from "../booking/booking.model.ts";
import { MAX_SEATS_PER_TRIP } from "../booking/booking.service.ts";
import {
  trainCollection,
  type ClassType,
  type CoachConfig,
  type ITrain,
  type SeatType,
} from "../train/train.model.ts";
import trainService from "../train/train.service.ts";

interface StationDoc {
  _id?: ObjectId;
  name: string;
  code: string;
  city: string;
  isActive?: boolean;
}

interface ScheduleDoc {
  _id?: ObjectId;
  trainId: ObjectId;
  journeyDate: string;
  departureAt?: Date;
  status: "ACTIVE" | "DELAYED" | "CANCELLED";
}

interface StationSummary {
  stationId: string;
  name: string;
  code: string;
  city: string;
}

export interface RouteStopSummary {
  stopOrder: number;
  stationId: string;
  stationName: string;
  stationCode: string;
  city: string;
  distanceFromOrigin: number;
  arrivalTimeOffsetMins: number | null;
  departureTimeOffsetMins: number | null;
}

interface SegmentFareSummary {
  classType: ClassType;
  baseFarePerSeat: number;
  serviceChargePerSeat: number;
  totalFarePerSeat: number;
  coachCount: number;
  availableSeatCount?: number;
}

interface CoachAvailabilitySummary {
  coachName: string;
  classType: ClassType;
  totalSeats: number;
  availableCount: number;
  lockedCount: number;
  bookedCount: number;
  baseFarePerSeat: number;
  serviceChargePerSeat: number;
  totalFarePerSeat: number;
  availableSeats: { seatNumber: string; seatType: SeatType }[];
  lockedSeats: string[];
  bookedSeats: string[];
}

type SeatOccupancyState = "CONFIRMED" | "LOCKED";

const stationCollection = db.collection<StationDoc>("stations");
const scheduleCollection = db.collection<ScheduleDoc>("schedules");

const journeyDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "date must be in YYYY-MM-DD format.");

const searchTrainsArgSchema = z.object({
  from: z.string().trim().min(1).max(100).optional(),
  to: z.string().trim().min(1).max(100).optional(),
  date: journeyDateSchema.optional(),
  seatClass: z.enum(["ALL", "SHOVON_CHAIR", "SNIGDHA", "AC_B"]).optional(),
  limit: z.number().int().min(1).max(10).optional(),
});

const seatAvailabilityArgSchema = z.object({
  trainId: z.string().trim().min(1).optional(),
  trainNumber: z.string().trim().min(1).optional(),
  journeyDate: journeyDateSchema,
  fromStation: z.string().trim().min(1).max(100).optional(),
  toStation: z.string().trim().min(1).max(100).optional(),
  fromOrder: z.number().int().min(1).optional(),
  toOrder: z.number().int().min(1).optional(),
  coachName: z.string().trim().min(1).max(30).optional(),
  classType: z.enum(["SHOVON_CHAIR", "SNIGDHA", "AC_B"]).optional(),
});

function buildSeatLookupKey(coachName: string, seatNumber: string): string {
  return `${coachName.trim().toUpperCase()}::${seatNumber.trim().toUpperCase()}`;
}

// রুট স্টপগুলোর সব stationId একসাথে stations কালেকশন থেকে লোড করে Map বানায়
async function loadStationsMap(
  stationIds: ObjectId[]
): Promise<Map<string, StationSummary>> {
  const stationMap = new Map<string, StationSummary>();
  if (stationIds.length === 0) {
    return stationMap;
  }

  const uniqueIds = Array.from(
    new Map(stationIds.map((id) => [id.toHexString(), id])).values()
  );

  const stations = await stationCollection
    .find(
      { _id: { $in: uniqueIds } },
      { projection: { name: 1, code: 1, city: 1 } }
    )
    .toArray();

  for (const station of stations) {
    if (!station._id) {
      continue;
    }
    const id = station._id.toHexString();
    stationMap.set(id, {
      stationId: id,
      name: station.name,
      code: station.code,
      city: station.city,
    });
  }

  return stationMap;
}

// ট্রেনের routeStops সাজিয়ে প্রতিটি স্টপে স্টেশনের নাম ও কোড যুক্ত করে
function buildRouteStopsWithStations(
  train: Pick<ITrain, "routeStops">,
  stationMap: Map<string, StationSummary>
): RouteStopSummary[] {
  return [...train.routeStops]
    .sort((a, b) => a.stopOrder - b.stopOrder)
    .map((stop) => {
      const stationId = stop.stationId.toHexString();
      const station = stationMap.get(stationId);
      return {
        stopOrder: stop.stopOrder,
        stationId,
        stationName: station?.name ?? "Unknown Station",
        stationCode: station?.code ?? "UNK",
        city: station?.city ?? "Unknown",
        distanceFromOrigin: stop.distanceFromOrigin,
        arrivalTimeOffsetMins: stop.arrivalTimeOffsetMins,
        departureTimeOffsetMins: stop.departureTimeOffsetMins,
      };
    });
}

// স্টেশনের কোড, নাম বা শহরের নাম অনুযায়ী ট্রেনের রুটের ভেতর মিল থাকা স্টপ খুঁজে বের করে
function findMatchingStopInTrain(
  stops: readonly RouteStopSummary[],
  query: string
): RouteStopSummary | undefined {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return undefined;
  }

  return (
    stops.find((stop) => stop.stationCode.toLowerCase() === normalized) ??
    stops.find((stop) => stop.stationName.toLowerCase() === normalized) ??
    stops.find((stop) => stop.city.toLowerCase() === normalized) ??
    stops.find(
      (stop) =>
        stop.stationName.toLowerCase().includes(normalized) ||
        stop.city.toLowerCase().includes(normalized)
    )
  );
}

// নির্দিষ্ট ট্রেন ও যাত্রার তারিখের জন্য সেগমেন্ট ওভারল্যাপ অনুযায়ী দখলকৃত/লকড সিটের ম্যাপ তৈরি করে
async function loadOccupiedSeatsForSegment(
  trainId: ObjectId,
  journeyDate: string,
  fromOrder: number,
  toOrder: number
): Promise<Map<string, SeatOccupancyState>> {
  const now = new Date();
  // Query-time লক মেয়াদ যাচাই: CONFIRMED অথবা মেয়াদোত্তীর্ণ হয়নি এমন LOCKED বুকিং নেওয়া হচ্ছে
  const activeBookings = await bookingCollection
    .find(
      {
        trainId,
        journeyDate,
        $or: [
          { status: "CONFIRMED" },
          { status: "LOCKED", lockExpiresAt: { $gt: now } },
        ],
      },
      {
        projection: {
          status: 1,
          fromOrder: 1,
          toOrder: 1,
          coachName: 1,
          seatNumbers: 1,
          passengers: 1,
        },
      }
    )
    .toArray();

  const occupiedMap = new Map<string, SeatOccupancyState>();

  for (const booking of activeBookings) {
    const overlaps = hasSegmentOverlap(
      { fromOrder: booking.fromOrder, toOrder: booking.toOrder },
      { fromOrder, toOrder }
    );
    if (!overlaps) {
      continue;
    }

    const nextState: SeatOccupancyState =
      booking.status === "CONFIRMED" ? "CONFIRMED" : "LOCKED";

    if (booking.passengers && booking.passengers.length > 0) {
      for (const passenger of booking.passengers) {
        const key = buildSeatLookupKey(passenger.coachName, passenger.seatNumber);
        const existing = occupiedMap.get(key);
        if (!existing || (existing === "LOCKED" && nextState === "CONFIRMED")) {
          occupiedMap.set(key, nextState);
        }
      }
      continue;
    }

    for (const seatNumber of booking.seatNumbers) {
      const key = buildSeatLookupKey(booking.coachName, seatNumber);
      const existing = occupiedMap.get(key);
      if (!existing || (existing === "LOCKED" && nextState === "CONFIRMED")) {
        occupiedMap.set(key, nextState);
      }
    }
  }

  return occupiedMap;
}

// নির্দিষ্ট সেগমেন্টের জন্য প্রতিটি ক্লাস ও কোচের আসল ভাড়া এবং সিট প্রাপ্যতা হিসাব করে
function buildCoachAndClassAvailability(
  train: Pick<ITrain, "coaches" | "fareConfig">,
  fromStop: RouteStopSummary,
  toStop: RouteStopSummary,
  occupiedMap?: Map<string, SeatOccupancyState>,
  filters?: { coachName?: string; classType?: ClassType }
): {
  distanceKm: number;
  classSummaries: SegmentFareSummary[];
  coaches: CoachAvailabilitySummary[];
} {
  const distanceKm = calculateSegmentDistanceKm(fromStop, toStop);
  const classBuckets = new Map<ClassType, CoachConfig[]>();

  for (const coach of train.coaches) {
    if (filters?.classType && coach.classType !== filters.classType) {
      continue;
    }
    if (
      filters?.coachName &&
      coach.coachName.toUpperCase() !== filters.coachName.trim().toUpperCase()
    ) {
      continue;
    }
    const list = classBuckets.get(coach.classType) ?? [];
    list.push(coach);
    classBuckets.set(coach.classType, list);
  }

  const coachSummaries: CoachAvailabilitySummary[] = [];
  const classSummaries: SegmentFareSummary[] = [];

  for (const [classType, coaches] of classBuckets.entries()) {
    const { perSeatBaseFares, fareBreakdown } = calculateBookingFareBreakdown(
      train.fareConfig,
      distanceKm,
      [classType]
    );
    const baseFarePerSeat = perSeatBaseFares[0] ?? 0;
    const serviceChargePerSeat = fareBreakdown.serviceCharge;
    const totalFarePerSeat = fareBreakdown.totalFare;

    let classAvailableSeats = 0;

    for (const coach of coaches) {
      const availableSeats: { seatNumber: string; seatType: SeatType }[] = [];
      const lockedSeats: string[] = [];
      const bookedSeats: string[] = [];

      for (const seat of coach.seats) {
        const key = buildSeatLookupKey(coach.coachName, seat.seatNumber);
        const state = occupiedMap?.get(key);
        if (state === "CONFIRMED") {
          bookedSeats.push(seat.seatNumber);
        } else if (state === "LOCKED") {
          lockedSeats.push(seat.seatNumber);
        } else {
          availableSeats.push({
            seatNumber: seat.seatNumber,
            seatType: seat.seatType,
          });
        }
      }

      classAvailableSeats += availableSeats.length;

      coachSummaries.push({
        coachName: coach.coachName,
        classType: coach.classType,
        totalSeats: coach.totalSeats,
        availableCount: availableSeats.length,
        lockedCount: lockedSeats.length,
        bookedCount: bookedSeats.length,
        baseFarePerSeat,
        serviceChargePerSeat,
        totalFarePerSeat,
        availableSeats,
        lockedSeats,
        bookedSeats,
      });
    }

    classSummaries.push({
      classType,
      baseFarePerSeat,
      serviceChargePerSeat,
      totalFarePerSeat,
      coachCount: coaches.length,
      ...(occupiedMap ? { availableSeatCount: classAvailableSeats } : {}),
    });
  }

  return {
    distanceKm,
    classSummaries,
    coaches: coachSummaries,
  };
}

// স্টেশন, তারিখ ও আসন শ্রেণি অনুযায়ী সক্রিয় ট্রেন ও সেগমেন্ট ভাড়া খুঁজে দেয়
export async function executeSearchTrains(
  rawArgs: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const parsed = searchTrainsArgSchema.safeParse(rawArgs);
  if (!parsed.success) {
    return {
      error: "Invalid search_trains arguments.",
      details: parsed.error.flatten().fieldErrors,
    };
  }

  const { from, to, date, seatClass, limit = 5 } = parsed.data;

  const matchedTrains = await trainService.getAllTrains({
    from,
    to,
    date,
    seatClass,
  });

  const activeTrains = matchedTrains
    .filter((train) => train.isActive)
    .slice(0, limit);

  if (activeTrains.length === 0) {
    return {
      found: false,
      count: 0,
      trains: [],
      message: "No active trains matched the requested route or class filter.",
    };
  }

  const allStationIds = activeTrains.flatMap((train) =>
    train.routeStops.map((stop) => stop.stationId)
  );
  const stationMap = await loadStationsMap(allStationIds);

  const scheduleByTrainId = new Map<string, ScheduleDoc>();
  if (date) {
    const trainIds = activeTrains
      .map((train) => train._id)
      .filter((id): id is ObjectId => id instanceof ObjectId);
    const schedules = await scheduleCollection
      .find({ trainId: { $in: trainIds }, journeyDate: date })
      .toArray();
    for (const schedule of schedules) {
      scheduleByTrainId.set(schedule.trainId.toHexString(), schedule);
    }
  }

  const results = await Promise.all(
    activeTrains.map(async (train) => {
      const trainId = train._id.toHexString();
      const routeStops = buildRouteStopsWithStations(train, stationMap);

      const fromStop = from
        ? findMatchingStopInTrain(routeStops, from)
        : undefined;
      const toStop = to ? findMatchingStopInTrain(routeStops, to) : undefined;
      const hasValidSegment =
        fromStop !== undefined &&
        toStop !== undefined &&
        fromStop.stopOrder < toStop.stopOrder;

      const schedule = date ? scheduleByTrainId.get(trainId) : undefined;
      const scheduleStatus = schedule?.status ?? (date ? "ACTIVE" : null);

      let segmentInfo: Record<string, unknown> | null = null;
      if (hasValidSegment && fromStop && toStop) {
        const occupiedMap =
          date && scheduleStatus !== "CANCELLED"
            ? await loadOccupiedSeatsForSegment(
                train._id,
                date,
                fromStop.stopOrder,
                toStop.stopOrder
              )
            : undefined;

        const breakdown = buildCoachAndClassAvailability(
          train,
          fromStop,
          toStop,
          occupiedMap,
          seatClass && seatClass !== "ALL" ? { classType: seatClass } : undefined
        );

        segmentInfo = {
          fromStation: `${fromStop.stationName} (${fromStop.stationCode})`,
          toStation: `${toStop.stationName} (${toStop.stationCode})`,
          fromOrder: fromStop.stopOrder,
          toOrder: toStop.stopOrder,
          distanceKm: breakdown.distanceKm,
          fareOptionsByClass: breakdown.classSummaries,
        };
      }

      return {
        trainId,
        trainNumber: train.trainNumber,
        trainName: train.name,
        ...(date ? { journeyDate: date, scheduleStatus } : {}),
        routeStops: routeStops.map((stop) => ({
          stopOrder: stop.stopOrder,
          stationName: stop.stationName,
          stationCode: stop.stationCode,
          distanceFromOrigin: stop.distanceFromOrigin,
          arrivalTimeOffsetMins: stop.arrivalTimeOffsetMins,
          departureTimeOffsetMins: stop.departureTimeOffsetMins,
        })),
        coaches: train.coaches.map((coach) => ({
          coachName: coach.coachName,
          classType: coach.classType,
          totalSeats: coach.totalSeats,
        })),
        ...(segmentInfo ? { selectedSegment: segmentInfo } : {}),
      };
    })
  );

  return {
    found: true,
    count: results.length,
    currency: "BDT",
    serviceChargePerSeat: 20,
    maxSeatsPerTrip: MAX_SEATS_PER_TRIP,
    trains: results,
  };
}

// নির্দিষ্ট ট্রেন, তারিখ ও সেগমেন্টের জন্য লাইভ খালি সিট ও সার্ভার-হিসাবকৃত ভাড়া রিটার্ন করে
export async function executeGetSeatAvailability(
  rawArgs: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const parsed = seatAvailabilityArgSchema.safeParse(rawArgs);
  if (!parsed.success) {
    return {
      error: "Invalid get_seat_availability arguments.",
      details: parsed.error.flatten().fieldErrors,
    };
  }

  const {
    trainId,
    trainNumber,
    journeyDate,
    fromStation,
    toStation,
    fromOrder,
    toOrder,
    coachName,
    classType,
  } = parsed.data;

  if (!trainId && !trainNumber) {
    return {
      error: "Provide either trainId or trainNumber to check seat availability.",
    };
  }

  let train: WithId<ITrain> | null = null;
  if (trainId) {
    if (!ObjectId.isValid(trainId)) {
      return { error: "Invalid trainId format." };
    }
    train = await trainCollection.findOne({ _id: new ObjectId(trainId) });
  } else if (trainNumber) {
    const cleanedNumber = trainNumber.replace(/^#/, "").trim();
    train = await trainCollection.findOne({ trainNumber: cleanedNumber });
  }

  if (!train || !train.isActive) {
    return {
      found: false,
      error: "Requested train was not found or is currently inactive.",
    };
  }

  const stationMap = await loadStationsMap(
    train.routeStops.map((stop) => stop.stationId)
  );
  const routeStops = buildRouteStopsWithStations(train, stationMap);

  let resolvedFromStop: RouteStopSummary | undefined;
  let resolvedToStop: RouteStopSummary | undefined;

  if (fromOrder !== undefined && toOrder !== undefined) {
    resolvedFromStop = routeStops.find((stop) => stop.stopOrder === fromOrder);
    resolvedToStop = routeStops.find((stop) => stop.stopOrder === toOrder);
  } else if (fromStation && toStation) {
    resolvedFromStop = findMatchingStopInTrain(routeStops, fromStation);
    resolvedToStop = findMatchingStopInTrain(routeStops, toStation);
  } else {
    return {
      error:
        "Provide either (fromStation and toStation) or (fromOrder and toOrder).",
      trainId: train._id.toHexString(),
      trainNumber: train.trainNumber,
      trainName: train.name,
      routeStops,
    };
  }

  if (!resolvedFromStop || !resolvedToStop) {
    return {
      error:
        "One or both stations do not stop on this train's route. Check routeStops for valid stations.",
      trainId: train._id.toHexString(),
      trainNumber: train.trainNumber,
      trainName: train.name,
      routeStops,
    };
  }

  if (resolvedFromStop.stopOrder >= resolvedToStop.stopOrder) {
    return {
      error:
        "Invalid segment direction: origin stopOrder must be strictly before destination stopOrder.",
      trainId: train._id.toHexString(),
      trainNumber: train.trainNumber,
      trainName: train.name,
      routeStops,
    };
  }

  const schedule = await scheduleCollection.findOne({
    trainId: train._id,
    journeyDate,
  });

  if (schedule?.status === "CANCELLED") {
    return {
      found: true,
      bookable: false,
      trainId: train._id.toHexString(),
      trainNumber: train.trainNumber,
      trainName: train.name,
      journeyDate,
      scheduleStatus: "CANCELLED",
      message: "This train schedule is CANCELLED for the selected date.",
    };
  }

  const occupiedMap = await loadOccupiedSeatsForSegment(
    train._id,
    journeyDate,
    resolvedFromStop.stopOrder,
    resolvedToStop.stopOrder
  );

  const availability = buildCoachAndClassAvailability(
    train,
    resolvedFromStop,
    resolvedToStop,
    occupiedMap,
    { coachName, classType }
  );

  return {
    found: true,
    bookable: true,
    trainId: train._id.toHexString(),
    trainNumber: train.trainNumber,
    trainName: train.name,
    journeyDate,
    scheduleStatus: schedule?.status ?? "ACTIVE",
    segment: {
      fromStationId: resolvedFromStop.stationId,
      fromStation: `${resolvedFromStop.stationName} (${resolvedFromStop.stationCode})`,
      toStationId: resolvedToStop.stationId,
      toStation: `${resolvedToStop.stationName} (${resolvedToStop.stationCode})`,
      fromOrder: resolvedFromStop.stopOrder,
      toOrder: resolvedToStop.stopOrder,
      distanceKm: availability.distanceKm,
    },
    currency: "BDT",
    maxSeatsPerTrip: MAX_SEATS_PER_TRIP,
    fareOptionsByClass: availability.classSummaries,
    coaches: availability.coaches,
  };
}

// যাত্রী ও স্টাফ উভয়ের জন্য ট্রেন সার্চ ও লাইভ সিট দেখার রিড-অনলি Gemini টুল সংজ্ঞা
export const PASSENGER_BOOKING_READ_TOOLS: Interactions.Tool[] = [
  {
    type: "function",
    name: "search_trains",
    description:
      "Search active RailSheba trains by origin station, destination station, optional journey date (YYYY-MM-DD), and optional seat class. Returns matching trains, route stops, stop orders, server-computed fares per class, and available seat counts when date is given.",
    parameters: {
      type: "object",
      properties: {
        from: {
          type: "string",
          description:
            "Origin station name, city, or station code (e.g., 'Dhaka', 'DAC').",
        },
        to: {
          type: "string",
          description:
            "Destination station name, city, or station code (e.g., 'Khulna', 'Sylhet').",
        },
        date: {
          type: "string",
          description: "Optional journey date in YYYY-MM-DD format.",
        },
        seatClass: {
          type: "string",
          enum: ["ALL", "SHOVON_CHAIR", "SNIGDHA", "AC_B"],
          description: "Optional seat class filter.",
        },
        limit: {
          type: "integer",
          description: "Maximum number of trains to return (1 to 10, default 5).",
        },
      },
    },
  },
  {
    type: "function",
    name: "get_seat_availability",
    description:
      "Check live segment-based seat availability and exact server-calculated per-seat fares for a specific train, journey date (YYYY-MM-DD), and origin/destination segment. Counts both CONFIRMED bookings and active non-expired LOCKED seats overlapping the requested segment.",
    parameters: {
      type: "object",
      required: ["journeyDate"],
      properties: {
        trainId: {
          type: "string",
          description: "MongoDB trainId returned by search_trains.",
        },
        trainNumber: {
          type: "string",
          description:
            "Train number (e.g., '709', '863') if trainId is not already known.",
        },
        journeyDate: {
          type: "string",
          description: "Journey date in YYYY-MM-DD format.",
        },
        fromStation: {
          type: "string",
          description: "Origin station name, code, or city on this train route.",
        },
        toStation: {
          type: "string",
          description:
            "Destination station name, code, or city on this train route.",
        },
        fromOrder: {
          type: "integer",
          description:
            "Origin stopOrder on the train route (alternative to fromStation).",
        },
        toOrder: {
          type: "integer",
          description:
            "Destination stopOrder on the train route (alternative to toStation).",
        },
        coachName: {
          type: "string",
          description: "Optional coach filter (e.g., 'KA').",
        },
        classType: {
          type: "string",
          enum: ["SHOVON_CHAIR", "SNIGDHA", "AC_B"],
          description: "Optional seat class filter.",
        },
      },
    },
  },
];
