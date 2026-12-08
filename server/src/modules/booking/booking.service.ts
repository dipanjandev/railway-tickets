import { ObjectId, type ClientSession, type WithId } from "mongodb";
import { db, withMongoTransaction } from "../../config/db.ts";
import {
  calculateBookingFareBreakdown,
  calculateSegmentDistanceKm,
} from "../../utils/fare-calculator.ts";
import { hasSegmentOverlap } from "../../utils/segment-overlap.ts";
import {
  trainCollection,
  type ClassType,
  type CoachConfig,
  type ITrain,
  type RouteStop,
  type SeatType,
} from "../train/train.model.ts";
import { userCollection, type UserRole } from "../user/user.model.ts";
import {
  bookingCollection,
  ensureBookingIndexes,
  type BookingPassenger,
  type BookingPaymentStatus,
  type BookingStationSnapshot,
  type BookingStatus,
  type IBooking,
} from "./booking.model.ts";

// docs/RULES.md Section 2.2 ও 2.3 অনুযায়ী সিট লক মেয়াদ (৫ মিনিট) এবং প্রতি ট্রিপে সর্বোচ্চ ৪ সিট সীমা
export const SEAT_LOCK_DURATION_SECONDS = 300;
export const MAX_SEATS_PER_TRIP = 4;

interface StationDoc {
  _id?: ObjectId;
  name: string;
  code: string;
  city: string;
}

interface ScheduleDoc {
  _id?: ObjectId;
  trainId: ObjectId;
  journeyDate: string;
  departureAt: Date;
  status: "ACTIVE" | "DELAYED" | "CANCELLED";
}

interface BetterAuthSessionDoc {
  _id?: ObjectId;
  token: string;
  userId: ObjectId | string;
  expiresAt: Date;
}

const stationCollection = db.collection<StationDoc>("stations");
const scheduleCollection = db.collection<ScheduleDoc>("schedules");
const sessionCollection = db.collection<BetterAuthSessionDoc>("session");

export interface BookingActor {
  userId: ObjectId;
  name: string;
  email: string;
  role: UserRole;
}

export interface NormalizedBookingPassengerInput {
  name: string;
  coachName: string;
  seatNumber: string;
}

export interface CreateUnpaidBookingInput {
  trainId?: string | undefined;
  scheduleId?: string | undefined;
  journeyDate?: string | undefined;
  fromStationId?: string | undefined;
  toStationId?: string | undefined;
  fromOrder?: number | undefined;
  toOrder?: number | undefined;
  coachName?: string | undefined;
  seatNumbers?: string[] | undefined;
  passengers?: NormalizedBookingPassengerInput[] | undefined;
}

export interface BookingResponseDTO {
  bookingId: string;
  status: BookingStatus;
  paymentStatus: BookingPaymentStatus;
  lockExpiresAt: Date | null;
  expiresInSeconds: number;
  scheduleId: string | null;
  trainId: string;
  trainNumber: string;
  trainName: string;
  journeyDate: string;
  fromStation: {
    id: string;
    name: string;
    code: string;
    city: string;
  };
  toStation: {
    id: string;
    name: string;
    code: string;
    city: string;
  };
  fromOrder: number;
  toOrder: number;
  coachName: string;
  classType: ClassType;
  seatNumbers: string[];
  seatCount: number;
  passengers: BookingPassenger[];
  fareBreakdown: IBooking["fareBreakdown"];
  createdAt: Date;
  updatedAt: Date;
}

// অপারেটর/অ্যাডমিনের জন্য নির্দিষ্ট ট্রেনের বুকিংয়ের অ্যাকাউন্টধারী যাত্রীর সারসংক্ষেপ টাইপ
export interface TrainBookingCustomerDTO {
  id: string;
  name: string;
  email: string;
  phone: string | null;
}

// অপারেটর/অ্যাডমিনের ট্রেন-ভিত্তিক বুকিং তালিকার প্রতিটি বুকিং আইটেম
export interface OperatorTrainBookingItemDTO extends BookingResponseDTO {
  pnr: string | null;
  paymentRef: string | null;
  bookedBy: TrainBookingCustomerDTO | null;
}

// নির্দিষ্ট ট্রেনের বুকিং ও রাজস্ব সারসংক্ষেপ
export interface TrainBookingsSummaryDTO {
  totalBookings: number;
  confirmedCount: number;
  lockedCount: number;
  cancelledCount: number;
  totalSeatsBooked: number;
  paidRevenue: number;
}

// GET /api/v1/bookings/train/:trainId এন্ডপয়েন্টের পূর্ণ রেসপন্স টাইপ
export interface TrainBookingsResponseDTO {
  train: {
    id: string;
    trainNumber: string;
    name: string;
  };
  summary: TrainBookingsSummaryDTO;
  bookings: OperatorTrainBookingItemDTO[];
}

export class BookingServiceError extends Error {
  statusCode: number;
  code: string;
  details?: Record<string, unknown>;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    if (details !== undefined) {
      this.details = details;
    }
  }
}

function buildSeatKey(coachName: string, seatNumber: string): string {
  return `${coachName.trim()}::${seatNumber.trim()}`;
}

function parseBetterAuthCookieToken(cookieHeader: string | undefined): string | null {
  if (!cookieHeader) {
    return null;
  }

  const pairs = cookieHeader.split(";");
  for (const pair of pairs) {
    const eqIndex = pair.indexOf("=");
    if (eqIndex === -1) continue;
    const key = pair.slice(0, eqIndex).trim();
    const rawValue = pair.slice(eqIndex + 1).trim();

    if (
      key === "better-auth.session_token" ||
      key === "__Secure-better-auth.session_token"
    ) {
      const decoded = decodeURIComponent(rawValue);
      // Better Auth সেশন কুকির ফরম্যাট হলো `<token>.<signature>` — ডেটাবেসে মূল token অংশটি সংরক্ষিত থাকে
      const dotIndex = decoded.indexOf(".");
      const token = dotIndex !== -1 ? decoded.slice(0, dotIndex) : decoded;
      return token.trim() || null;
    }
  }

  return null;
}

/**
 * Better Auth সেশন কুকি অথবা ডেভেলপমেন্ট x-user-id হেডার থেকে প্রমাণিত ইউজার বের করে।
 * ক্লায়েন্ট থেকে পাঠানো কোনো role বিশ্বাস না করে সবসময় ডাটাবেজ থেকে ইউজার ও রোল পড়া হয়।
 */
export async function resolveBookingActor(
  cookieHeader: string | undefined,
  headerUserId: string | undefined
): Promise<BookingActor> {
  const sessionToken = parseBetterAuthCookieToken(cookieHeader);
  let resolvedUserObjectId: ObjectId | null = null;

  if (sessionToken) {
    const activeSession = await sessionCollection.findOne({
      token: sessionToken,
      expiresAt: { $gt: new Date() },
    });

    if (!activeSession) {
      throw new BookingServiceError(
        401,
        "UNAUTHORIZED",
        "Your session has expired or is invalid. Please sign in again."
      );
    }

    const rawSessionUserId = String(activeSession.userId);
    if (!ObjectId.isValid(rawSessionUserId)) {
      throw new BookingServiceError(
        401,
        "UNAUTHORIZED",
        "Authenticated session does not reference a valid user."
      );
    }
    resolvedUserObjectId = new ObjectId(rawSessionUserId);
  } else if (headerUserId && headerUserId.trim().length > 0) {
    const trimmedHeader = headerUserId.trim();
    if (!ObjectId.isValid(trimmedHeader)) {
      throw new BookingServiceError(
        401,
        "UNAUTHORIZED",
        "Valid authentication session or x-user-id header is required."
      );
    }
    resolvedUserObjectId = new ObjectId(trimmedHeader);
  }

  if (!resolvedUserObjectId) {
    throw new BookingServiceError(
      401,
      "UNAUTHORIZED",
      "Authentication required to perform booking operations."
    );
  }

  const user = await userCollection.findOne({ _id: resolvedUserObjectId });
  if (!user) {
    throw new BookingServiceError(
      401,
      "UNAUTHORIZED",
      "Authenticated user account was not found."
    );
  }

  if (user.banned) {
    throw new BookingServiceError(
      403,
      "FORBIDDEN",
      "This account is restricted from making bookings."
    );
  }

  return {
    userId: resolvedUserObjectId,
    name: user.name,
    email: user.email,
    role: user.role ?? "user",
  };
}

function toBookingDTO(doc: WithId<IBooking>, now = new Date()): BookingResponseDTO {
  const expiresInSeconds =
    doc.status === "LOCKED" && doc.lockExpiresAt
      ? Math.max(0, Math.floor((doc.lockExpiresAt.getTime() - now.getTime()) / 1000))
      : 0;

  return {
    bookingId: doc._id.toHexString(),
    status: doc.status,
    paymentStatus: doc.paymentStatus,
    lockExpiresAt: doc.lockExpiresAt ?? null,
    expiresInSeconds,
    scheduleId: doc.scheduleId ? doc.scheduleId.toHexString() : null,
    trainId: doc.trainId.toHexString(),
    trainNumber: doc.trainNumber,
    trainName: doc.trainName,
    journeyDate: doc.journeyDate,
    fromStation: {
      id: doc.fromStation.stationId.toHexString(),
      name: doc.fromStation.name,
      code: doc.fromStation.code,
      city: doc.fromStation.city,
    },
    toStation: {
      id: doc.toStation.stationId.toHexString(),
      name: doc.toStation.name,
      code: doc.toStation.code,
      city: doc.toStation.city,
    },
    fromOrder: doc.fromOrder,
    toOrder: doc.toOrder,
    coachName: doc.coachName,
    classType: doc.classType,
    seatNumbers: doc.seatNumbers,
    seatCount: doc.seatCount,
    passengers: doc.passengers,
    fareBreakdown: doc.fareBreakdown,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

// রুট স্টপ থেকে শুরুর স্টপ (fromStop) ও গন্তব্য স্টপ (toStop) বের করে দিকনির্দেশনা (fromOrder < toOrder) যাচাই করে
function resolveSegmentStops(
  train: ITrain,
  input: CreateUnpaidBookingInput
): { fromStop: RouteStop; toStop: RouteStop } {
  let fromStop: RouteStop | undefined;
  let toStop: RouteStop | undefined;

  if (input.fromStationId && input.toStationId) {
    fromStop = train.routeStops.find(
      (stop) => String(stop.stationId) === input.fromStationId
    );
    toStop = train.routeStops.find(
      (stop) => String(stop.stationId) === input.toStationId
    );
  } else if (input.fromOrder !== undefined && input.toOrder !== undefined) {
    fromStop = train.routeStops.find(
      (stop) => stop.stopOrder === input.fromOrder
    );
    toStop = train.routeStops.find((stop) => stop.stopOrder === input.toOrder);
  }

  if (!fromStop || !toStop) {
    throw new BookingServiceError(
      400,
      "INVALID_ROUTE_SEGMENT",
      "The selected origin or destination stop does not exist on this train route."
    );
  }

  if (fromStop.stopOrder >= toStop.stopOrder) {
    throw new BookingServiceError(
      400,
      "INVALID_ROUTE_SEGMENT",
      "Destination stopOrder must be strictly greater than origin stopOrder."
    );
  }

  return { fromStop, toStop };
}

interface VerifiedSeatSelection {
  passengerName: string;
  coachName: string;
  classType: ClassType;
  seatNumber: string;
  seatType: SeatType;
  seatKey: string;
}

// ট্রেনের কোচ কনফিগ অনুযায়ী সব সিটের অস্তিত্ব ও ডুপ্লিকেট সিলেকশন যাচাই করে
function verifyRequestedSeats(
  train: ITrain,
  actor: BookingActor,
  input: CreateUnpaidBookingInput
): VerifiedSeatSelection[] {
  const normalizedInputs: NormalizedBookingPassengerInput[] =
    input.passengers && input.passengers.length > 0
      ? input.passengers
      : (input.seatNumbers ?? []).map((seatNumber) => ({
          name: actor.name,
          coachName: input.coachName ?? "",
          seatNumber,
        }));

  if (
    normalizedInputs.length === 0 ||
    normalizedInputs.length > MAX_SEATS_PER_TRIP
  ) {
    throw new BookingServiceError(
      400,
      "SEAT_LIMIT_EXCEEDED",
      `A booking must contain between 1 and ${MAX_SEATS_PER_TRIP} seats.`
    );
  }

  const coachMap = new Map<string, CoachConfig>(
    train.coaches.map((coach) => [coach.coachName, coach])
  );

  const seenSeatKeys = new Set<string>();
  const verified: VerifiedSeatSelection[] = [];

  for (const entry of normalizedInputs) {
    const coach = coachMap.get(entry.coachName);
    if (!coach) {
      throw new BookingServiceError(
        400,
        "INVALID_COACH",
        `Coach '${entry.coachName}' does not exist on this train.`
      );
    }

    const seat = coach.seats.find((item) => item.seatNumber === entry.seatNumber);
    if (!seat) {
      throw new BookingServiceError(
        400,
        "INVALID_SEAT",
        `Seat '${entry.seatNumber}' does not exist in coach '${entry.coachName}'.`
      );
    }

    const seatKey = buildSeatKey(coach.coachName, seat.seatNumber);
    if (seenSeatKeys.has(seatKey)) {
      throw new BookingServiceError(
        400,
        "DUPLICATE_SEAT_SELECTION",
        `Seat '${seat.seatNumber}' in coach '${coach.coachName}' was selected more than once.`
      );
    }
    seenSeatKeys.add(seatKey);

    verified.push({
      passengerName: entry.name.trim(),
      coachName: coach.coachName,
      classType: coach.classType,
      seatNumber: seat.seatNumber,
      seatType: seat.seatType,
      seatKey,
    });
  }

  return verified;
}

async function resolveStationSnapshot(
  stationId: ObjectId,
  session?: ClientSession
): Promise<BookingStationSnapshot> {
  const station = await stationCollection.findOne(
    { _id: stationId },
    session ? { session } : undefined
  );

  return {
    stationId,
    name: station?.name ?? "Unknown Station",
    code: station?.code ?? "UNK",
    city: station?.city ?? "Unknown",
  };
}

/**
 * নতুন আনপেইড বুকিং সেভ করার মূল সার্ভিস।
 * MongoDB ট্রানজেকশনের ভেতরে সেগমেন্ট ওভারল্যাপ, ৪-সিট সীমা এবং সার্ভার-সাইড ভাড়া যাচাই করে
 * status: "LOCKED" (৫ মিনিট TTL) এবং paymentStatus: "UNPAID" অবস্থায় বুকিং সংরক্ষণ করে।
 */
async function createUnpaidBooking(
  input: CreateUnpaidBookingInput,
  actor: BookingActor
): Promise<BookingResponseDTO> {
  await ensureBookingIndexes();

  return withMongoTransaction(async (session) => {
    const sessionOpts = session ? { session } : undefined;
    let scheduleObjectId: ObjectId | undefined;
    let resolvedTrainId = input.trainId;
    let resolvedJourneyDate = input.journeyDate;

    // ১. যদি scheduleId দেওয়া থাকে তবে schedules কালেকশন থেকে ট্রিপ যাচাই করা হচ্ছে
    if (input.scheduleId) {
      scheduleObjectId = new ObjectId(input.scheduleId);
      const schedule = await scheduleCollection.findOne(
        { _id: scheduleObjectId },
        sessionOpts
      );

      if (!schedule) {
        throw new BookingServiceError(
          404,
          "SCHEDULE_NOT_FOUND",
          "The requested train schedule does not exist."
        );
      }

      if (schedule.status === "CANCELLED") {
        throw new BookingServiceError(
          409,
          "SCHEDULE_CANCELLED",
          "This train schedule has been cancelled and cannot be booked."
        );
      }

      if (resolvedTrainId && String(schedule.trainId) !== resolvedTrainId) {
        throw new BookingServiceError(
          400,
          "INVALID_SCHEDULE_TRAIN",
          "The provided scheduleId does not belong to the specified trainId."
        );
      }

      resolvedTrainId = schedule.trainId.toHexString();
      resolvedJourneyDate = schedule.journeyDate;
    }

    if (!resolvedTrainId || !ObjectId.isValid(resolvedTrainId)) {
      throw new BookingServiceError(
        400,
        "INVALID_TRAIN_ID",
        "A valid trainId is required."
      );
    }

    if (!resolvedJourneyDate) {
      throw new BookingServiceError(
        400,
        "VALIDATION_ERROR",
        "journeyDate (YYYY-MM-DD) is required."
      );
    }

    // ২. সক্রিয় ট্রেন ও রুট স্টপ যাচাই
    const trainObjectId = new ObjectId(resolvedTrainId);
    const train = await trainCollection.findOne(
      { _id: trainObjectId },
      sessionOpts
    );

    if (!train || !train.isActive) {
      throw new BookingServiceError(
        404,
        "TRAIN_NOT_FOUND",
        "The requested train does not exist or is currently inactive."
      );
    }

    const { fromStop, toStop } = resolveSegmentStops(train, input);
    const verifiedSeats = verifyRequestedSeats(train, actor, input);
    const requestedSeatKeys = verifiedSeats.map((item) => item.seatKey);

    const now = new Date();
    const lockExpiresAt = new Date(
      now.getTime() + SEAT_LOCK_DURATION_SECONDS * 1000
    );

    // ৩. সক্রিয় বুকিং ফিল্টার: কনফার্মড অথবা মেয়াদোত্তীর্ণ হয়নি এমন LOCKED বুকিং (TTL + query-time guard)
    const tripFilter = scheduleObjectId
      ? { scheduleId: scheduleObjectId }
      : { trainId: trainObjectId, journeyDate: resolvedJourneyDate };

    const activeStatusFilter = {
      $or: [
        { status: "CONFIRMED" as const },
        { status: "LOCKED" as const, lockExpiresAt: { $gt: now } },
      ],
    };

    // ৪. একজন যাত্রী নির্দিষ্ট ট্রিপে সর্বোচ্চ ৪টির বেশি সক্রিয় সিট রাখতে পারবেন না (docs/RULES.md Section 2.3)
    const userActiveBookings = await bookingCollection
      .find(
        {
          ...tripFilter,
          userId: actor.userId,
          ...activeStatusFilter,
        },
        { ...sessionOpts, projection: { seatCount: 1 } }
      )
      .toArray();

    const existingUserSeatCount = userActiveBookings.reduce(
      (sum, booking) => sum + booking.seatCount,
      0
    );

    if (existingUserSeatCount + verifiedSeats.length > MAX_SEATS_PER_TRIP) {
      throw new BookingServiceError(
        400,
        "SEAT_LIMIT_EXCEEDED",
        `A passenger can lock or book a maximum of ${MAX_SEATS_PER_TRIP} seats per trip.`,
        {
          existingSeatCount: existingUserSeatCount,
          requestedSeatCount: verifiedSeats.length,
          maxAllowed: MAX_SEATS_PER_TRIP,
        }
      );
    }

    // ৫. Segment Overlap যাচাই: একই সিটে ওভারল্যাপিং সেগমেন্ট থাকলে 409 SEAT_CONFLICT রিটার্ন করা হবে
    const candidateBookings = await bookingCollection
      .find(
        {
          ...tripFilter,
          ...activeStatusFilter,
          seatKeys: { $in: requestedSeatKeys },
        },
        {
          ...sessionOpts,
          projection: { fromOrder: 1, toOrder: 1, passengers: 1, seatKeys: 1 },
        }
      )
      .toArray();

    const conflictingSeatNumberSet = new Set<string>();
    const requestedKeySet = new Set(requestedSeatKeys);

    for (const existing of candidateBookings) {
      const overlaps = hasSegmentOverlap(
        { fromOrder: existing.fromOrder, toOrder: existing.toOrder },
        { fromOrder: fromStop.stopOrder, toOrder: toStop.stopOrder }
      );

      if (!overlaps) {
        continue;
      }

      for (const passenger of existing.passengers) {
        const key = buildSeatKey(passenger.coachName, passenger.seatNumber);
        if (requestedKeySet.has(key)) {
          conflictingSeatNumberSet.add(passenger.seatNumber);
        }
      }
    }

    if (conflictingSeatNumberSet.size > 0) {
      throw new BookingServiceError(
        409,
        "SEAT_CONFLICT",
        "One or more selected seats are already locked or booked for this segment.",
        {
          conflictingSeats: Array.from(conflictingSeatNumberSet),
        }
      );
    }

    // ৬. সার্ভার-সাইড থেকে দূরত্ব ও ক্লাস অনুযায়ী ভাড়া হিসাব করা হচ্ছে (Zero Client Trust)
    const segmentDistanceKm = calculateSegmentDistanceKm(fromStop, toStop);
    const { perSeatBaseFares, fareBreakdown } = calculateBookingFareBreakdown(
      train.fareConfig,
      segmentDistanceKm,
      verifiedSeats.map((item) => item.classType)
    );

    const bookingPassengers: BookingPassenger[] = verifiedSeats.map(
      (item, index) => ({
        name: item.passengerName,
        coachName: item.coachName,
        classType: item.classType,
        seatNumber: item.seatNumber,
        seatType: item.seatType,
        baseFare: perSeatBaseFares[index] ?? 0,
      })
    );

    const uniqueCoachNames = Array.from(
      new Set(verifiedSeats.map((item) => item.coachName))
    );
    const [fromStation, toStation] = await Promise.all([
      resolveStationSnapshot(fromStop.stationId, session),
      resolveStationSnapshot(toStop.stationId, session),
    ]);

    const newBooking: IBooking = {
      userId: actor.userId,
      ...(scheduleObjectId ? { scheduleId: scheduleObjectId } : {}),
      trainId: trainObjectId,
      trainNumber: train.trainNumber,
      trainName: train.name,
      journeyDate: resolvedJourneyDate,
      fromStationId: fromStop.stationId,
      toStationId: toStop.stationId,
      fromStation,
      toStation,
      fromOrder: fromStop.stopOrder,
      toOrder: toStop.stopOrder,
      coachName: uniqueCoachNames.join(", "),
      classType: verifiedSeats[0].classType,
      seatNumbers: verifiedSeats.map((item) => item.seatNumber),
      seatKeys: requestedSeatKeys,
      seatCount: verifiedSeats.length,
      passengers: bookingPassengers,
      fareBreakdown,
      status: "LOCKED",
      paymentStatus: "UNPAID",
      lockExpiresAt,
      createdAt: now,
      updatedAt: now,
    };

    const insertResult = await bookingCollection.insertOne(
      newBooking,
      sessionOpts
    );

    return toBookingDTO(
      {
        ...newBooking,
        _id: insertResult.insertedId,
      },
      now
    );
  });
}

// TTL ক্লিনআপ ~৬০ সেকেন্ড পরপর চললেও মেয়াদোত্তীর্ণ LOCKED বুকিং কুয়েরি ফলাফলে না দেখানোর হেল্পার
function isActiveOrFinalizedBooking(
  doc: Pick<IBooking, "status" | "lockExpiresAt">,
  now: Date
): boolean {
  return (
    doc.status !== "LOCKED" ||
    (doc.lockExpiresAt !== undefined && doc.lockExpiresAt > now)
  );
}

// বুকিং লিস্টিংয়ের অভিন্ন MongoDB ফিল্টার তৈরির হেল্পার
function buildBookingListFilter(
  baseQuery: Record<string, unknown>,
  filters?: {
    journeyDate?: string | undefined;
    status?: BookingStatus | undefined;
    paymentStatus?: BookingPaymentStatus | undefined;
  }
): Record<string, unknown> {
  const query: Record<string, unknown> = { ...baseQuery };

  if (filters?.journeyDate) {
    query.journeyDate = filters.journeyDate;
  }
  if (filters?.status) {
    query.status = filters.status;
  }
  if (filters?.paymentStatus) {
    query.paymentStatus = filters.paymentStatus;
  }

  return query;
}

// ট্রেনের বুকিংগুলোর বুকিং স্ট্যাটাস, সক্রিয় সিট ও পেইড আয়ের সারসংক্ষেপ হিসাব করে
function buildTrainBookingsSummary(
  docs: Array<WithId<IBooking>>
): TrainBookingsSummaryDTO {
  let confirmedCount = 0;
  let lockedCount = 0;
  let cancelledCount = 0;
  let totalSeatsBooked = 0;
  let paidRevenue = 0;

  for (const doc of docs) {
    if (doc.status === "CONFIRMED") {
      confirmedCount += 1;
      totalSeatsBooked += doc.seatCount;
    } else if (doc.status === "LOCKED") {
      lockedCount += 1;
      totalSeatsBooked += doc.seatCount;
    } else if (doc.status === "CANCELLED") {
      cancelledCount += 1;
    }

    if (doc.paymentStatus === "PAID") {
      paidRevenue += doc.fareBreakdown.totalFare;
    }
  }

  return {
    totalBookings: docs.length,
    confirmedCount,
    lockedCount,
    cancelledCount,
    totalSeatsBooked,
    paidRevenue,
  };
}

// বুকিং তালিকার সব ইউজারের নাম/ইমেইল/ফোন একবারে user কালেকশন থেকে লোড করে Map আকারে ফেরত দেয়
async function loadBookingCustomersMap(
  userIds: ObjectId[]
): Promise<Map<string, TrainBookingCustomerDTO>> {
  const customerMap = new Map<string, TrainBookingCustomerDTO>();
  if (userIds.length === 0) {
    return customerMap;
  }

  const users = await userCollection
    .find(
      { _id: { $in: userIds } },
      { projection: { name: 1, email: 1, phone: 1 } }
    )
    .toArray();

  for (const user of users) {
    const id = user._id.toHexString();
    customerMap.set(id, {
      id,
      name: user.name,
      email: user.email,
      phone: user.phone ?? null,
    });
  }

  return customerMap;
}

/**
 * লগইন করা ইউজারের নিজের বুকিং তালিকা লোড করে (মেয়াদোত্তীর্ণ না হওয়া UNPAID/LOCKED সহ)।
 */
async function getMyBookings(
  actor: BookingActor,
  filters?: {
    status?: BookingStatus | undefined;
    paymentStatus?: BookingPaymentStatus | undefined;
  }
): Promise<BookingResponseDTO[]> {
  const now = new Date();
  const query = buildBookingListFilter({ userId: actor.userId }, filters);

  const docs = await bookingCollection
    .find(query)
    .sort({ createdAt: -1 })
    .toArray();

  return docs
    .filter((doc) => isActiveOrFinalizedBooking(doc, now))
    .map((doc) => toBookingDTO(doc, now));
}

/**
 * নির্দিষ্ট একটি ট্রেনের সব বৈধ বুকিং তালিকা লোড করে (শুধুমাত্র operator ও admin অনুমোদিত)।
 */
async function getBookingsByTrainId(
  trainId: string,
  actor: BookingActor,
  filters?: {
    journeyDate?: string | undefined;
    status?: BookingStatus | undefined;
    paymentStatus?: BookingPaymentStatus | undefined;
  }
): Promise<TrainBookingsResponseDTO> {
  // Zero Client Trust: শুধুমাত্র ডাটাবেজ-যাচাইকৃত operator বা admin রোল অনুমোদিত
  if (actor.role !== "operator" && actor.role !== "admin") {
    throw new BookingServiceError(
      403,
      "FORBIDDEN",
      "Only operator and admin roles can view bookings for a train."
    );
  }

  if (!ObjectId.isValid(trainId)) {
    throw new BookingServiceError(
      400,
      "INVALID_TRAIN_ID",
      "Invalid train ID."
    );
  }

  await ensureBookingIndexes();

  const trainObjectId = new ObjectId(trainId);
  const train = await trainCollection.findOne(
    { _id: trainObjectId },
    { projection: { trainNumber: 1, name: 1 } }
  );

  if (!train) {
    throw new BookingServiceError(
      404,
      "TRAIN_NOT_FOUND",
      "Train not found."
    );
  }

  const now = new Date();
  const query = buildBookingListFilter({ trainId: trainObjectId }, filters);

  const rawDocs = await bookingCollection
    .find(query)
    .sort({ createdAt: -1 })
    .toArray();

  // মেয়াদোত্তীর্ণ LOCKED বুকিং বাদ দিয়ে শুধু কার্যকর বুকিং রাখা হচ্ছে
  const validDocs = rawDocs.filter((doc) =>
    isActiveOrFinalizedBooking(doc, now)
  );

  // ডুপ্লিকেট বাদ দিয়ে সংশ্লিষ্ট সব বুকিংকারীর অ্যাকাউন্ট তথ্য একবারে লোড করা হচ্ছে
  const uniqueUserIds: ObjectId[] = [];
  const seenUserKeys = new Set<string>();
  for (const doc of validDocs) {
    const key = doc.userId.toHexString();
    if (!seenUserKeys.has(key)) {
      seenUserKeys.add(key);
      uniqueUserIds.push(doc.userId);
    }
  }

  const customerMap = await loadBookingCustomersMap(uniqueUserIds);

  const bookings: OperatorTrainBookingItemDTO[] = validDocs.map((doc) => ({
    ...toBookingDTO(doc, now),
    pnr: doc.pnr ?? null,
    paymentRef: doc.paymentRef ?? null,
    bookedBy: customerMap.get(doc.userId.toHexString()) ?? null,
  }));

  return {
    train: {
      id: trainObjectId.toHexString(),
      trainNumber: train.trainNumber,
      name: train.name,
    },
    summary: buildTrainBookingsSummary(validDocs),
    bookings,
  };
}

/**
 * নির্দিষ্ট একটি বুকিংয়ের বিস্তারিত রিটার্ন করে (মালিকানা অথবা admin/operator যাচাইসহ)।
 */
async function getBookingById(
  bookingId: string,
  actor: BookingActor
): Promise<BookingResponseDTO> {
  if (!ObjectId.isValid(bookingId)) {
    throw new BookingServiceError(
      400,
      "INVALID_BOOKING_ID",
      "Invalid booking ID."
    );
  }

  const now = new Date();
  const doc = await bookingCollection.findOne({ _id: new ObjectId(bookingId) });

  if (!doc) {
    throw new BookingServiceError(
      404,
      "BOOKING_NOT_FOUND",
      "Booking record not found."
    );
  }

  const isPrivileged = actor.role === "admin" || actor.role === "operator";
  if (!isPrivileged && !doc.userId.equals(actor.userId)) {
    throw new BookingServiceError(
      403,
      "FORBIDDEN",
      "You are not allowed to access another user's booking."
    );
  }

  if (
    doc.status === "LOCKED" &&
    (!doc.lockExpiresAt || doc.lockExpiresAt <= now)
  ) {
    throw new BookingServiceError(
      410,
      "LOCK_EXPIRED",
      "This unpaid seat lock has expired. Please create a new booking."
    );
  }

  return toBookingDTO(doc, now);
}

export default {
  resolveBookingActor,
  createUnpaidBooking,
  getMyBookings,
  getBookingsByTrainId,
  getBookingById,
};
