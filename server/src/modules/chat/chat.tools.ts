import type { Interactions } from "@google/genai";
import { ObjectId, type WithId } from "mongodb";
import { z } from "zod";
import type { AuthenticatedActor } from "../../middleware/auth.middleware.ts";
import {
  bookingCollection,
  type BookingPaymentStatus,
  type BookingStatus,
  type IBooking,
} from "../booking/booking.model.ts";
import {
  paymentCollection,
  type IPayment,
  type PaymentCurrency,
  type PaymentStatus,
} from "../payment/payment.model.ts";
import type { ClassType } from "../train/train.model.ts";
import { userCollection } from "../user/user.model.ts";
import {
  executeCreateChatBooking,
  executeGetSeatAvailability,
  executeSearchTrains,
  PASSENGER_BOOKING_TOOLS,
} from "./chat.booking-tools.ts";

// চ্যাট টুল রেসপন্সে ব্যবহৃত বুকিং তথ্যের স্ট্রাকচার্ড DTO
export interface ChatToolBookingSummary {
  bookingId: string;
  pnr: string | null;
  status: BookingStatus;
  paymentStatus: BookingPaymentStatus;
  trainNumber: string;
  trainName: string;
  journeyDate: string;
  fromStation: string;
  toStation: string;
  coachName: string;
  classType: ClassType;
  seatNumbers: string[];
  seatCount: number;
  totalFare: number;
  currency: PaymentCurrency;
  transactionId: string | null;
  bankTransactionId: string | null;
  paymentMethod: string | null;
  paidAt: string | null;
  createdAt: string;
}

// চ্যাট টুল রেসপন্সে ব্যবহৃত পেমেন্ট তথ্যের স্ট্রাকচার্ড DTO
export interface ChatToolPaymentSummary {
  paymentId: string;
  transactionId: string;
  validationId: string | null;
  bankTransactionId: string | null;
  status: PaymentStatus;
  amount: number;
  currency: PaymentCurrency;
  cardType: string | null;
  paidAt: string | null;
  createdAt: string;
  bookingId: string;
  bookingStatus: BookingStatus | null;
  pnr: string | null;
  trainName: string | null;
  trainNumber: string | null;
  journeyDate: string | null;
  route: string | null;
  customerName?: string | null;
  customerEmail?: string | null;
}

export interface ChatToolExecutionResult {
  isError: boolean;
  data: Record<string, unknown>;
}

const bookingStatusArgSchema = z.object({
  status: z.enum(["CONFIRMED", "LOCKED", "CANCELLED"]).optional(),
});

const recentBookingsArgSchema = z.object({
  limit: z.number().int().min(1).max(10).optional(),
  status: z.enum(["CONFIRMED", "LOCKED", "CANCELLED"]).optional(),
});

const paymentStatusArgSchema = z.object({
  status: z
    .enum(["INITIATED", "PAID", "FAILED", "CANCELLED", "REFUNDED"])
    .optional(),
});

const recentPaymentsArgSchema = z.object({
  limit: z.number().int().min(1).max(10).optional(),
  status: z
    .enum(["INITIATED", "PAID", "FAILED", "CANCELLED", "REFUNDED"])
    .optional(),
});

// মেয়াদোত্তীর্ণ LOCKED বুকিং বাদ দিয়ে শুধু কার্যকর বা সম্পন্ন বুকিং ফিল্টার করা হচ্ছে
function isActiveOrFinalizedBooking(
  doc: Pick<IBooking, "status" | "lockExpiresAt">,
  now: Date,
): boolean {
  return (
    doc.status !== "LOCKED" ||
    (doc.lockExpiresAt !== undefined && doc.lockExpiresAt > now)
  );
}

function toIsoStringOrNull(value: Date | undefined): string | null {
  return value ? value.toISOString() : null;
}

function isPrivilegedRole(actor: AuthenticatedActor): boolean {
  return actor.role === "operator" || actor.role === "admin";
}

// একাধিক bookingId-এর বিপরীতে সর্বশেষ পেমেন্ট ডকুমেন্টগুলো একবারে লোড করে Map বানায়
async function loadPaymentsByBookingIds(
  bookingIds: ObjectId[],
): Promise<Map<string, WithId<IPayment>>> {
  const paymentMap = new Map<string, WithId<IPayment>>();
  if (bookingIds.length === 0) {
    return paymentMap;
  }

  const payments = await paymentCollection
    .find({ bookingId: { $in: bookingIds } })
    .sort({ paidAt: -1, createdAt: -1 })
    .toArray();

  for (const payment of payments) {
    const key = payment.bookingId.toHexString();
    const existing = paymentMap.get(key);
    // PAID পেমেন্টকে অগ্রাধিকার দেওয়া হচ্ছে যাতে একই বুকিংয়ের সফল ট্রানজ্যাকশন আইডি আগে দেখায়
    if (
      !existing ||
      (existing.status !== "PAID" && payment.status === "PAID")
    ) {
      paymentMap.set(key, payment);
    }
  }

  return paymentMap;
}

// একাধিক bookingId দিয়ে বুকিং তথ্য একবারে লোড করার হেল্পার
async function loadBookingsMapByIds(
  bookingIds: ObjectId[],
): Promise<Map<string, WithId<IBooking>>> {
  const bookingMap = new Map<string, WithId<IBooking>>();
  if (bookingIds.length === 0) {
    return bookingMap;
  }

  const bookings = await bookingCollection
    .find({ _id: { $in: bookingIds } })
    .toArray();

  for (const booking of bookings) {
    bookingMap.set(booking._id.toHexString(), booking);
  }

  return bookingMap;
}

// অপারেটর ও অ্যাডমিনের পেমেন্ট সারাংশে যাত্রীর নাম ও ইমেইল যুক্ত করার হেল্পার
async function loadUsersMapByIds(
  userIds: ObjectId[],
): Promise<Map<string, { name: string; email: string }>> {
  const userMap = new Map<string, { name: string; email: string }>();
  if (userIds.length === 0) {
    return userMap;
  }

  const users = await userCollection
    .find({ _id: { $in: userIds } }, { projection: { name: 1, email: 1 } })
    .toArray();

  for (const user of users) {
    userMap.set(user._id.toHexString(), {
      name: user.name,
      email: user.email,
    });
  }

  return userMap;
}

function toChatBookingSummary(
  booking: WithId<IBooking>,
  payment: WithId<IPayment> | undefined,
): ChatToolBookingSummary {
  return {
    bookingId: booking._id.toHexString(),
    pnr: booking.pnr ?? null,
    status: booking.status,
    paymentStatus: booking.paymentStatus,
    trainNumber: booking.trainNumber,
    trainName: booking.trainName,
    journeyDate: booking.journeyDate,
    fromStation: `${booking.fromStation.name} (${booking.fromStation.code})`,
    toStation: `${booking.toStation.name} (${booking.toStation.code})`,
    coachName: booking.coachName,
    classType: booking.classType,
    seatNumbers: booking.seatNumbers,
    seatCount: booking.seatCount,
    totalFare: booking.fareBreakdown.totalFare,
    currency: "BDT",
    transactionId: payment?.providerTransactionId ?? booking.paymentRef ?? null,
    bankTransactionId: payment?.bankTransactionId ?? null,
    paymentMethod: payment?.cardType ?? null,
    paidAt: toIsoStringOrNull(payment?.paidAt),
    createdAt: booking.createdAt.toISOString(),
  };
}

function toChatPaymentSummary(
  payment: WithId<IPayment>,
  booking: WithId<IBooking> | undefined,
  customer?: { name: string; email: string },
): ChatToolPaymentSummary {
  const summary: ChatToolPaymentSummary = {
    paymentId: payment._id.toHexString(),
    transactionId: payment.providerTransactionId,
    validationId: payment.providerValidationId ?? null,
    bankTransactionId: payment.bankTransactionId ?? null,
    status: payment.status,
    amount: payment.amount,
    currency: payment.currency,
    cardType: payment.cardType ?? null,
    paidAt: toIsoStringOrNull(payment.paidAt),
    createdAt: payment.createdAt.toISOString(),
    bookingId: payment.bookingId.toHexString(),
    bookingStatus: booking?.status ?? null,
    pnr: booking?.pnr ?? null,
    trainName: booking?.trainName ?? null,
    trainNumber: booking?.trainNumber ?? null,
    journeyDate: booking?.journeyDate ?? null,
    route: booking
      ? `${booking.fromStation.name} to ${booking.toStation.name}`
      : null,
  };

  if (customer) {
    summary.customerName = customer.name;
    summary.customerEmail = customer.email;
  }

  return summary;
}

// ইউজারের নিজের সর্বশেষ বুকিং ও নিশ্চিতকৃত (CONFIRMED) বুকিং/ট্রানজ্যাকশন আইডি নিয়ে আসে
async function executeGetMyLatestBooking(
  actor: AuthenticatedActor,
  rawArgs: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const parsed = bookingStatusArgSchema.safeParse(rawArgs);
  if (!parsed.success) {
    return { error: "Invalid arguments for get_my_latest_booking." };
  }

  const now = new Date();
  const filter: Record<string, unknown> = { userId: actor.userId };
  if (parsed.data.status) {
    filter.status = parsed.data.status;
  }

  const docs = await bookingCollection
    .find(filter)
    .sort({ createdAt: -1 })
    .limit(20)
    .toArray();

  const validDocs = docs.filter((doc) => isActiveOrFinalizedBooking(doc, now));
  const latestDoc = validDocs[0];

  if (!latestDoc) {
    return {
      found: false,
      message: parsed.data.status
        ? `No active ${parsed.data.status} bookings found for your account.`
        : "No bookings found for your account.",
    };
  }

  const latestConfirmedDoc = parsed.data.status
    ? undefined
    : validDocs.find((doc) => doc.status === "CONFIRMED");

  const targetIds = [latestDoc._id];
  if (latestConfirmedDoc && !latestConfirmedDoc._id.equals(latestDoc._id)) {
    targetIds.push(latestConfirmedDoc._id);
  }

  const paymentMap = await loadPaymentsByBookingIds(targetIds);
  const latestBooking = toChatBookingSummary(
    latestDoc,
    paymentMap.get(latestDoc._id.toHexString()),
  );

  const latestConfirmedBooking =
    latestConfirmedDoc && !latestConfirmedDoc._id.equals(latestDoc._id)
      ? toChatBookingSummary(
          latestConfirmedDoc,
          paymentMap.get(latestConfirmedDoc._id.toHexString()),
        )
      : undefined;

  return {
    found: true,
    latestBooking,
    ...(latestConfirmedBooking ? { latestConfirmedBooking } : {}),
  };
}

// ইউজারের নিজের সাম্প্রতিক বুকিং তালিকা ও ট্রানজ্যাকশন আইডি লোড করে
async function executeGetMyRecentBookings(
  actor: AuthenticatedActor,
  rawArgs: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const parsed = recentBookingsArgSchema.safeParse(rawArgs);
  if (!parsed.success) {
    return { error: "Invalid arguments for get_my_recent_bookings." };
  }

  const limit = parsed.data.limit ?? 5;
  const now = new Date();
  const filter: Record<string, unknown> = { userId: actor.userId };
  if (parsed.data.status) {
    filter.status = parsed.data.status;
  }

  const docs = await bookingCollection
    .find(filter)
    .sort({ createdAt: -1 })
    .limit(limit * 2)
    .toArray();

  const validDocs = docs
    .filter((doc) => isActiveOrFinalizedBooking(doc, now))
    .slice(0, limit);

  if (validDocs.length === 0) {
    return {
      found: false,
      count: 0,
      bookings: [],
      message: "No matching bookings found for your account.",
    };
  }

  const paymentMap = await loadPaymentsByBookingIds(
    validDocs.map((doc) => doc._id),
  );
  const bookings = validDocs.map((doc) =>
    toChatBookingSummary(doc, paymentMap.get(doc._id.toHexString())),
  );

  return {
    found: true,
    count: bookings.length,
    bookings,
  };
}

// ইউজারের নিজের সর্বশেষ পেমেন্ট ও ট্রানজ্যাকশন আইডি লোড করে
async function executeGetMyLatestPayment(
  actor: AuthenticatedActor,
  rawArgs: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const parsed = paymentStatusArgSchema.safeParse(rawArgs);
  if (!parsed.success) {
    return { error: "Invalid arguments for get_my_latest_payment." };
  }

  const filter: Record<string, unknown> = { userId: actor.userId };
  if (parsed.data.status) {
    filter.status = parsed.data.status;
  }

  const latestPaymentDoc = await paymentCollection.findOne(filter, {
    sort: { paidAt: -1, createdAt: -1 },
  });

  if (!latestPaymentDoc) {
    return {
      found: false,
      message: "No payment records found for your account.",
    };
  }

  const latestPaidDoc =
    !parsed.data.status && latestPaymentDoc.status !== "PAID"
      ? await paymentCollection.findOne(
          { userId: actor.userId, status: "PAID" },
          { sort: { paidAt: -1, createdAt: -1 } },
        )
      : null;

  const bookingIds = [latestPaymentDoc.bookingId];
  if (
    latestPaidDoc &&
    !latestPaidDoc.bookingId.equals(latestPaymentDoc.bookingId)
  ) {
    bookingIds.push(latestPaidDoc.bookingId);
  }
  const bookingMap = await loadBookingsMapByIds(bookingIds);

  return {
    found: true,
    latestPayment: toChatPaymentSummary(
      latestPaymentDoc,
      bookingMap.get(latestPaymentDoc.bookingId.toHexString()),
    ),
    ...(latestPaidDoc
      ? {
          latestPaidPayment: toChatPaymentSummary(
            latestPaidDoc,
            bookingMap.get(latestPaidDoc.bookingId.toHexString()),
          ),
        }
      : {}),
  };
}

// শুধুমাত্র অপারেটর ও অ্যাডমিনের জন্য সিস্টেমের সর্বশেষ পেমেন্ট ট্রানজ্যাকশন আইডি লোড করে
async function executeGetLatestSystemPayment(
  actor: AuthenticatedActor,
  rawArgs: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  // Zero Client Trust: অপারেটর বা অ্যাডমিন ছাড়া কেউ সিস্টেমের অন্য পেমেন্ট দেখতে পারবে না
  if (!isPrivilegedRole(actor)) {
    return {
      error:
        "FORBIDDEN: Only operators and admins can access system-wide payments.",
    };
  }

  const parsed = paymentStatusArgSchema.safeParse(rawArgs);
  if (!parsed.success) {
    return { error: "Invalid arguments for get_latest_system_payment." };
  }

  const filter: Record<string, unknown> = {};
  if (parsed.data.status) {
    filter.status = parsed.data.status;
  }

  const latestPaymentDoc = await paymentCollection.findOne(filter, {
    sort: { paidAt: -1, createdAt: -1 },
  });

  if (!latestPaymentDoc) {
    return {
      found: false,
      message: "No payment records exist in the system yet.",
    };
  }

  const latestPaidDoc =
    !parsed.data.status && latestPaymentDoc.status !== "PAID"
      ? await paymentCollection.findOne(
          { status: "PAID" },
          { sort: { paidAt: -1, createdAt: -1 } },
        )
      : null;

  const paymentDocs = latestPaidDoc
    ? [latestPaymentDoc, latestPaidDoc]
    : [latestPaymentDoc];
  const [bookingMap, userMap] = await Promise.all([
    loadBookingsMapByIds(paymentDocs.map((doc) => doc.bookingId)),
    loadUsersMapByIds(paymentDocs.map((doc) => doc.userId)),
  ]);

  return {
    found: true,
    latestPayment: toChatPaymentSummary(
      latestPaymentDoc,
      bookingMap.get(latestPaymentDoc.bookingId.toHexString()),
      userMap.get(latestPaymentDoc.userId.toHexString()),
    ),
    ...(latestPaidDoc
      ? {
          latestPaidPayment: toChatPaymentSummary(
            latestPaidDoc,
            bookingMap.get(latestPaidDoc.bookingId.toHexString()),
            userMap.get(latestPaidDoc.userId.toHexString()),
          ),
        }
      : {}),
  };
}

// শুধুমাত্র অপারেটর ও অ্যাডমিনের জন্য সাম্প্রতিক সিস্টেম পেমেন্ট তালিকা লোড করে
async function executeGetRecentSystemPayments(
  actor: AuthenticatedActor,
  rawArgs: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  if (!isPrivilegedRole(actor)) {
    return {
      error:
        "FORBIDDEN: Only operators and admins can access system-wide payments.",
    };
  }

  const parsed = recentPaymentsArgSchema.safeParse(rawArgs);
  if (!parsed.success) {
    return { error: "Invalid arguments for get_recent_system_payments." };
  }

  const limit = parsed.data.limit ?? 5;
  const filter: Record<string, unknown> = {};
  if (parsed.data.status) {
    filter.status = parsed.data.status;
  }

  const paymentDocs = await paymentCollection
    .find(filter)
    .sort({ paidAt: -1, createdAt: -1 })
    .limit(limit)
    .toArray();

  if (paymentDocs.length === 0) {
    return {
      found: false,
      count: 0,
      payments: [],
      message: "No matching system payments found.",
    };
  }

  const [bookingMap, userMap] = await Promise.all([
    loadBookingsMapByIds(paymentDocs.map((doc) => doc.bookingId)),
    loadUsersMapByIds(paymentDocs.map((doc) => doc.userId)),
  ]);

  const payments = paymentDocs.map((doc) =>
    toChatPaymentSummary(
      doc,
      bookingMap.get(doc.bookingId.toHexString()),
      userMap.get(doc.userId.toHexString()),
    ),
  );

  return {
    found: true,
    count: payments.length,
    payments,
  };
}

const PASSENGER_TOOLS: Interactions.Tool[] = [
  ...PASSENGER_BOOKING_TOOLS,
  {
    type: "function",
    name: "get_my_latest_booking",
    description:
      "Get the authenticated user's own latest booking confirmation details, status, route, seats, fare, PNR, and payment transaction ID.",
    parameters: {
      type: "object",
      properties: {
        status: {
          type: "string",
          enum: ["CONFIRMED", "LOCKED", "CANCELLED"],
          description: "Optional booking status filter.",
        },
      },
    },
  },
  {
    type: "function",
    name: "get_my_recent_bookings",
    description:
      "Get the authenticated user's own recent bookings along with their statuses and payment transaction IDs.",
    parameters: {
      type: "object",
      properties: {
        limit: {
          type: "integer",
          description: "Number of bookings to return (1 to 10, default 5).",
        },
        status: {
          type: "string",
          enum: ["CONFIRMED", "LOCKED", "CANCELLED"],
          description: "Optional booking status filter.",
        },
      },
    },
  },
  {
    type: "function",
    name: "get_my_latest_payment",
    description:
      "Get the authenticated user's own latest payment transaction ID, amount, payment method, and linked booking summary.",
    parameters: {
      type: "object",
      properties: {
        status: {
          type: "string",
          enum: ["INITIATED", "PAID", "FAILED", "CANCELLED", "REFUNDED"],
          description: "Optional payment status filter.",
        },
      },
    },
  },
];

const PRIVILEGED_PAYMENT_TOOLS: Interactions.Tool[] = [
  {
    type: "function",
    name: "get_latest_system_payment",
    description:
      "OPERATOR and ADMIN ONLY. Get the latest system-wide payment transaction across all passengers, including transaction ID, bank transaction ID, amount, payment status, customer info, and booking details.",
    parameters: {
      type: "object",
      properties: {
        status: {
          type: "string",
          enum: ["INITIATED", "PAID", "FAILED", "CANCELLED", "REFUNDED"],
          description: "Optional payment status filter.",
        },
      },
    },
  },
  {
    type: "function",
    name: "get_recent_system_payments",
    description:
      "OPERATOR and ADMIN ONLY. List recent system-wide payment transactions across all passengers.",
    parameters: {
      type: "object",
      properties: {
        limit: {
          type: "integer",
          description: "Number of payments to return (1 to 10, default 5).",
        },
        status: {
          type: "string",
          enum: ["INITIATED", "PAID", "FAILED", "CANCELLED", "REFUNDED"],
          description: "Optional payment status filter.",
        },
      },
    },
  },
];

// প্রমাণিত ইউজারের রোল অনুযায়ী কেবল অনুমোদিত Gemini ফাংশন টুলগুলো সরবরাহ করে
export function getChatToolsForActor(
  actor: AuthenticatedActor,
): Interactions.Tool[] {
  if (isPrivilegedRole(actor)) {
    return [...PASSENGER_TOOLS, ...PRIVILEGED_PAYMENT_TOOLS];
  }
  return PASSENGER_TOOLS;
}

// Gemini-র অনুরোধ করা টুলটি যাচাইকৃত ইউজারের হয়ে নিরাপদে চালায়
export async function executeChatTool(
  name: string,
  rawArgs: Record<string, unknown>,
  actor: AuthenticatedActor,
): Promise<ChatToolExecutionResult> {
  try {
    switch (name) {
      case "search_trains": {
        const result = await executeSearchTrains(rawArgs);
        return {
          isError: typeof result.error === "string",
          data: result,
        };
      }
      case "get_seat_availability": {
        const result = await executeGetSeatAvailability(rawArgs);
        return {
          isError: typeof result.error === "string",
          data: result,
        };
      }
      case "create_chat_booking": {
        const result = await executeCreateChatBooking(actor, rawArgs);
        return {
          isError: typeof result.error === "string",
          data: result,
        };
      }
      case "get_my_latest_booking":
        return {
          isError: false,
          data: await executeGetMyLatestBooking(actor, rawArgs),
        };
      case "get_my_recent_bookings":
        return {
          isError: false,
          data: await executeGetMyRecentBookings(actor, rawArgs),
        };
      case "get_my_latest_payment":
        return {
          isError: false,
          data: await executeGetMyLatestPayment(actor, rawArgs),
        };
      case "get_latest_system_payment": {
        const result = await executeGetLatestSystemPayment(actor, rawArgs);
        return {
          isError: typeof result.error === "string",
          data: result,
        };
      }
      case "get_recent_system_payments": {
        const result = await executeGetRecentSystemPayments(actor, rawArgs);
        return {
          isError: typeof result.error === "string",
          data: result,
        };
      }
      default:
        return {
          isError: true,
          data: { error: `Unknown tool requested: ${name}` },
        };
    }
  } catch (error: unknown) {
    console.error(`Chat tool ${name} failed:`, error);
    return {
      isError: true,
      data: {
        error:
          error instanceof Error
            ? error.message
            : "Failed to query railway ticketing data.",
      },
    };
  }
}
