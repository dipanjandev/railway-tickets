import type { Interactions } from "@google/genai";
import { ObjectId, type WithId } from "mongodb";
import { z } from "zod";
import { db } from "../../config/db.ts";
import type { AuthenticatedActor } from "../../middleware/auth.middleware.ts";
import {
  calculateBookingFareBreakdown,
  calculateSegmentDistanceKm,
} from "../../utils/fare-calculator.ts";
import { hasSegmentOverlap } from "../../utils/segment-overlap.ts";
import { bookingCollection } from "../booking/booking.model.ts";
import bookingService, {
  BookingServiceError,
  MAX_SEATS_PER_TRIP,
  type NormalizedBookingPassengerInput,
} from "../booking/booking.service.ts";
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

const chatBookingPassengerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Passenger name must be at least 2 characters.")
    .max(100, "Passenger name cannot exceed 100 characters."),
  coachName: z.string().trim().min(1, "Coach name is required."),
  seatNumber: z.string().trim().min(1, "Seat number is required."),
});

const createChatBookingArgSchema = z.object({
  trainId: z.string().trim().min(1).optional(),
  trainNumber: z.string().trim().min(1).optional(),
  journeyDate: journeyDateSchema,
  fromStation: z.string().trim().min(1).max(100).optional(),
  toStation: z.string().trim().min(1).max(100).optional(),
  fromStationId: z.string().trim().min(1).optional(),
  toStationId: z.string().trim().min(1).optional(),
  fromOrder: z.number().int().min(1).optional(),
  toOrder: z.number().int().min(1).optional(),
  passengers: z
    .array(chatBookingPassengerSchema)
    .min(1, "At least 1 passenger is required.")
    .max(
      MAX_SEATS_PER_TRIP,
      `At most ${MAX_SEATS_PER_TRIP} seats can be booked per trip.`
    ),
  userConfirmed: z.boolean(),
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

// trainId অথবা trainNumber দিয়ে ডাটাবেজ থেকে সক্রিয় ট্রেন ডকুমেন্ট খুঁজে আনে
async function resolveActiveTrainByIdOrNumber(params: {
  trainId?: string | undefined;
  trainNumber?: string | undefined;
}): Promise<
  | { ok: true; train: WithId<ITrain> }
  | { ok: false; errorPayload: Record<string, unknown> }
> {
  if (!params.trainId && !params.trainNumber) {
    return {
      ok: false,
      errorPayload: {
        error: "Provide either trainId or trainNumber.",
      },
    };
  }

  let train: WithId<ITrain> | null = null;
  if (params.trainId) {
    if (!ObjectId.isValid(params.trainId)) {
      return {
        ok: false,
        errorPayload: { error: "Invalid trainId format." },
      };
    }
    train = await trainCollection.findOne({ _id: new ObjectId(params.trainId) });
  } else if (params.trainNumber) {
    const cleanedNumber = params.trainNumber.replace(/^#/, "").trim();
    train = await trainCollection.findOne({ trainNumber: cleanedNumber });
  }

  if (!train || !train.isActive) {
    return {
      ok: false,
      errorPayload: {
        found: false,
        error: "Requested train was not found or is currently inactive.",
      },
    };
  }

  return { ok: true, train };
}

// ট্রেনের রুট স্টপ থেকে শুরুর ও গন্তব্য স্টপ যাচাই করে দিকনির্দেশনা নিশ্চিত করে
function resolveTrainSegmentStops(
  train: WithId<ITrain>,
  routeStops: readonly RouteStopSummary[],
  params: {
    fromStation?: string | undefined;
    toStation?: string | undefined;
    fromStationId?: string | undefined;
    toStationId?: string | undefined;
    fromOrder?: number | undefined;
    toOrder?: number | undefined;
  }
):
  | {
      ok: true;
      fromStop: RouteStopSummary;
      toStop: RouteStopSummary;
    }
  | {
      ok: false;
      errorPayload: Record<string, unknown>;
    } {
  let fromStop: RouteStopSummary | undefined;
  let toStop: RouteStopSummary | undefined;

  if (params.fromOrder !== undefined && params.toOrder !== undefined) {
    fromStop = routeStops.find((stop) => stop.stopOrder === params.fromOrder);
    toStop = routeStops.find((stop) => stop.stopOrder === params.toOrder);
  } else if (params.fromStationId && params.toStationId) {
    fromStop = routeStops.find(
      (stop) => stop.stationId === params.fromStationId
    );
    toStop = routeStops.find((stop) => stop.stationId === params.toStationId);
  } else if (params.fromStation && params.toStation) {
    fromStop = findMatchingStopInTrain(routeStops, params.fromStation);
    toStop = findMatchingStopInTrain(routeStops, params.toStation);
  } else {
    return {
      ok: false,
      errorPayload: {
        error:
          "Provide either (fromStation and toStation) or (fromOrder and toOrder).",
        trainId: train._id.toHexString(),
        trainNumber: train.trainNumber,
        trainName: train.name,
        routeStops,
      },
    };
  }

  if (!fromStop || !toStop) {
    return {
      ok: false,
      errorPayload: {
        error:
          "One or both stations do not stop on this train's route. Check routeStops for valid stations.",
        trainId: train._id.toHexString(),
        trainNumber: train.trainNumber,
        trainName: train.name,
        routeStops,
      },
    };
  }

  if (fromStop.stopOrder >= toStop.stopOrder) {
    return {
      ok: false,
      errorPayload: {
        error:
          "Invalid segment direction: origin stopOrder must be strictly before destination stopOrder.",
        trainId: train._id.toHexString(),
        trainNumber: train.trainNumber,
        trainName: train.name,
        routeStops,
      },
    };
  }

  return { ok: true, fromStop, toStop };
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

  const { journeyDate, coachName, classType } = parsed.data;

  const trainResult = await resolveActiveTrainByIdOrNumber({
    trainId: parsed.data.trainId,
    trainNumber: parsed.data.trainNumber,
  });
  if (!trainResult.ok) {
    return trainResult.errorPayload;
  }

  const train = trainResult.train;
  const stationMap = await loadStationsMap(
    train.routeStops.map((stop) => stop.stationId)
  );
  const routeStops = buildRouteStopsWithStations(train, stationMap);

  const segmentResult = resolveTrainSegmentStops(train, routeStops, parsed.data);
  if (!segmentResult.ok) {
    return segmentResult.errorPayload;
  }

  const { fromStop: resolvedFromStop, toStop: resolvedToStop } = segmentResult;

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

// ট্রেনের কোচ ও সিট নম্বর কেস-ইনসেন্সিটিভভাবে যাচাই করে ক্যাননিকাল নাম ও সিট নম্বরে রূপান্তর করে
function normalizeBookingPassengersForTrain(
  train: WithId<ITrain>,
  passengers: readonly { name: string; coachName: string; seatNumber: string }[]
): NormalizedBookingPassengerInput[] {
  return passengers.map((passenger) => {
    const requestedCoach = passenger.coachName.trim().toLowerCase();
    const matchedCoach = train.coaches.find(
      (coach) => coach.coachName.trim().toLowerCase() === requestedCoach
    );

    const requestedSeat = passenger.seatNumber.trim().toLowerCase();
    const matchedSeat = matchedCoach?.seats.find(
      (seat) => seat.seatNumber.trim().toLowerCase() === requestedSeat
    );

    return {
      name: passenger.name.trim(),
      coachName: matchedCoach?.coachName ?? passenger.coachName.trim(),
      seatNumber: matchedSeat?.seatNumber ?? passenger.seatNumber.trim(),
    };
  });
}

// ইউজারের চূড়ান্ত সম্মতি নিয়ে অ্যাটমিক ট্রানজেকশনে আনপেইড (LOCKED) বুকিং তৈরি করে এবং চেকআউট পাথ দেয়
export async function executeCreateChatBooking(
  actor: AuthenticatedActor,
  rawArgs: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const parsed = createChatBookingArgSchema.safeParse(rawArgs);
  if (!parsed.success) {
    return {
      created: false,
      error: "Invalid booking details provided.",
      details: parsed.error.flatten().fieldErrors,
    };
  }

  // সেফটি গার্ড: ইউজার স্পষ্টভাবে কনফার্ম না করলে কখনো সিট লক করা হবে না
  if (!parsed.data.userConfirmed) {
    return {
      created: false,
      confirmationRequired: true,
      error:
        "User confirmation is required before locking seats. Summarize the train, date, route, passengers, seat numbers, and total fare, then ask the user to confirm before retrying with userConfirmed=true.",
    };
  }

  const trainResult = await resolveActiveTrainByIdOrNumber({
    trainId: parsed.data.trainId,
    trainNumber: parsed.data.trainNumber,
  });
  if (!trainResult.ok) {
    return {
      created: false,
      ...trainResult.errorPayload,
    };
  }

  const train = trainResult.train;
  const stationMap = await loadStationsMap(
    train.routeStops.map((stop) => stop.stationId)
  );
  const routeStops = buildRouteStopsWithStations(train, stationMap);

  const segmentResult = resolveTrainSegmentStops(train, routeStops, parsed.data);
  if (!segmentResult.ok) {
    return {
      created: false,
      ...segmentResult.errorPayload,
    };
  }

  const normalizedPassengers = normalizeBookingPassengersForTrain(
    train,
    parsed.data.passengers
  );

  // একই তারিখের schedule ডকুমেন্ট থাকলে সেটি লিংক করে দেওয়া হচ্ছে
  const existingSchedule = await scheduleCollection.findOne(
    { trainId: train._id, journeyDate: parsed.data.journeyDate },
    { projection: { _id: 1 } }
  );

  try {
    // Zero Client Trust: সার্ভারের অ্যাটমিক বুকিং সার্ভিসই ভাড়া, ৪-সিট সীমা ও সেগমেন্ট কনফ্লিক্ট যাচাই করবে
    const booking = await bookingService.createUnpaidBooking(
      {
        ...(existingSchedule?._id
          ? { scheduleId: existingSchedule._id.toHexString() }
          : {
              trainId: train._id.toHexString(),
              journeyDate: parsed.data.journeyDate,
            }),
        fromStationId: segmentResult.fromStop.stationId,
        toStationId: segmentResult.toStop.stationId,
        passengers: normalizedPassengers,
      },
      actor
    );

    return {
      created: true,
      bookingId: booking.bookingId,
      status: booking.status,
      paymentStatus: booking.paymentStatus,
      trainId: booking.trainId,
      trainNumber: booking.trainNumber,
      trainName: booking.trainName,
      journeyDate: booking.journeyDate,
      route: `${booking.fromStation.name} to ${booking.toStation.name}`,
      fromStation: `${booking.fromStation.name} (${booking.fromStation.code})`,
      toStation: `${booking.toStation.name} (${booking.toStation.code})`,
      coachName: booking.coachName,
      classType: booking.classType,
      seatNumbers: booking.seatNumbers,
      seatCount: booking.seatCount,
      passengers: booking.passengers.map((passenger) => ({
        name: passenger.name,
        coachName: passenger.coachName,
        seatNumber: passenger.seatNumber,
        seatType: passenger.seatType,
        baseFare: passenger.baseFare,
      })),
      fareBreakdown: booking.fareBreakdown,
      currency: "BDT",
      lockExpiresAt: booking.lockExpiresAt
        ? booking.lockExpiresAt.toISOString()
        : null,
      expiresInSeconds: booking.expiresInSeconds,
      checkoutPath: `/payment/${booking.bookingId}`,
    };
  } catch (error: unknown) {
    if (error instanceof BookingServiceError) {
      return {
        created: false,
        errorCode: error.code,
        error: error.message,
        ...(error.details ? { details: error.details } : {}),
      };
    }

    throw error;
  }
}

// যাত্রী ও স্টাফ উভয়ের জন্য ট্রেন সার্চ, লাইভ সিট দেখা ও কনফার্মেশনসহ বুকিং তৈরির Gemini টুল সংজ্ঞা
export const PASSENGER_BOOKING_TOOLS: Interactions.Tool[] = [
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
  {
    type: "function",
    name: "create_chat_booking",
    description:
      "Create an atomic unpaid LOCKED booking (held for 5 minutes) on behalf of the authenticated user and return the checkoutPath (/payment/<bookingId>). ONLY call this AFTER showing the complete summary (train, date, route, seats, passenger names, server-computed fare) and receiving explicit user confirmation.",
    parameters: {
      type: "object",
      required: ["journeyDate", "passengers", "userConfirmed"],
      properties: {
        trainId: {
          type: "string",
          description: "MongoDB trainId for the selected train.",
        },
        trainNumber: {
          type: "string",
          description: "Train number if trainId is unavailable.",
        },
        journeyDate: {
          type: "string",
          description: "Journey date in YYYY-MM-DD format.",
        },
        fromStation: {
          type: "string",
          description: "Origin station name, code, or city.",
        },
        toStation: {
          type: "string",
          description: "Destination station name, code, or city.",
        },
        fromStationId: {
          type: "string",
          description: "Origin station ObjectId if known.",
        },
        toStationId: {
          type: "string",
          description: "Destination station ObjectId if known.",
        },
        fromOrder: {
          type: "integer",
          description: "Origin stopOrder on the route.",
        },
        toOrder: {
          type: "integer",
          description: "Destination stopOrder on the route.",
        },
        passengers: {
          type: "array",
          description:
            "1 to 4 passengers, each matched with their exact coachName and available seatNumber.",
          items: {
            type: "object",
            required: ["name", "coachName", "seatNumber"],
            properties: {
              name: {
                type: "string",
                description: "Passenger full name (2-100 characters).",
              },
              coachName: {
                type: "string",
                description: "Coach name (e.g., 'KA').",
              },
              seatNumber: {
                type: "string",
                description: "Available seat number (e.g., 'KA-1').",
              },
            },
          },
        },
        userConfirmed: {
          type: "boolean",
          description:
            "Must be true ONLY if the user explicitly confirmed the full booking summary in the chat.",
        },
      },
    },
  },
];
