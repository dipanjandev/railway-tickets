import { ObjectId, type Filter } from "mongodb";
import SSLCommerzPayment from "sslcommerz-lts";
import "dotenv/config";
import { withMongoTransaction } from "../../config/db.ts";
import { bookingCollection } from "../booking/booking.model.ts";
import { userCollection } from "../user/user.model.ts";
import {
  paymentCollection,
  type IPayment,
  type PaymentCurrency,
  type PaymentProvider,
  type PaymentStatus,
} from "./payment.model.ts";

// ভ্যালিডেশন ব্যর্থতার কারণ কন্ট্রোলারে পাঠানোর জন্য কাস্টম এরর ক্লাস
export class PaymentValidationError extends Error {
  public readonly reason: string;

  constructor(reason: string, message?: string) {
    super(message ?? reason);
    this.name = "PaymentValidationError";
    this.reason = reason;
  }
}

export interface PaymentUserSummary {
  name: string;
  email: string;
}

export interface PaymentBookingSummary {
  pnr: string | null;
  trainNumber: string;
  trainName: string;
  journeyDate: string;
  fromStationName: string;
  toStationName: string;
  status: string;
  seatCount: number;
}

export interface PaymentListItemDTO {
  id: string;
  bookingId: string;
  userId: string;
  provider: PaymentProvider;
  providerTransactionId: string;
  providerValidationId?: string;
  status: PaymentStatus;
  amount: number;
  currency: PaymentCurrency;
  bankTransactionId?: string;
  cardType?: string;
  paidAt?: string;
  createdAt: string;
  updatedAt: string;
  user: PaymentUserSummary | null;
  booking: PaymentBookingSummary | null;
}

export interface LoadPaymentsQuery {
  filterUserId?: ObjectId;
  page: number;
  limit: number;
  status?: PaymentStatus;
}

export interface PaymentPaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface PaginatedPaymentsDTO {
  payments: PaymentListItemDTO[];
  pagination: PaymentPaginationMeta;
}

export interface VerifiedPaymentResult {
  tranId: string;
  valId: string;
  amount: string;
  bookingId: string;
}

// SSLCommerz ইনস্ট্যান্স তৈরির শেয়ার্ড হেল্পার
export const getSSLCz = () => {
  return new SSLCommerzPayment(
    process.env.SSL_COMMERZ_ID,
    process.env.SSL_COMMERZ_PASS,
    process.env.SSL_COMMERZ_IS_LIVE === "true",
  );
};

// পেজিনেশন (page, limit) ও ঐচ্ছিক status ফিল্টারসহ পেমেন্ট এবং সংশ্লিষ্ট ইউজার/বুকিং তথ্য লোড করা হচ্ছে
const loadAllPayments = async ({
  filterUserId,
  page,
  limit,
  status,
}: LoadPaymentsQuery): Promise<PaginatedPaymentsDTO> => {
  const query: Filter<IPayment> = {};
  if (filterUserId) {
    query.userId = filterUserId;
  }
  if (status) {
    query.status = status;
  }

  // এখানে স্কিপ করা হয়েছে?
  const skip = (page - 1) * limit;

  // মোট রেকর্ড সংখ্যা এবং বর্তমান পেজের স্লাইস সমান্তরালভাবে আনা হচ্ছে
  const [total, payments] = await Promise.all([
    paymentCollection.countDocuments(query),
    paymentCollection
      .find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .toArray(),
  ]);

  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
  const pagination: PaymentPaginationMeta = {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1 && totalPages > 0,
  };

  if (payments.length === 0) {
    return {
      payments: [],
      pagination,
    };
  }

  // N+1 কুয়েরি এড়াতে সব ইউজার ও বুকিং আইডি একসাথে ব্যাচ ($in) কুয়েরিতে আনা হচ্ছে
  const uniqueUserIds = Array.from(
    new Map(
      payments.map((item) => [String(item.userId), item.userId]),
    ).values(),
  );
  const uniqueBookingIds = Array.from(
    new Map(
      payments.map((item) => [String(item.bookingId), item.bookingId]),
    ).values(),
  );

  const [users, bookings] = await Promise.all([
    userCollection
      .find(
        { _id: { $in: uniqueUserIds } },
        { projection: { name: 1, email: 1 } },
      )
      .toArray(),
    bookingCollection
      .find(
        { _id: { $in: uniqueBookingIds } },
        {
          projection: {
            pnr: 1,
            trainNumber: 1,
            trainName: 1,
            journeyDate: 1,
            fromStation: 1,
            toStation: 1,
            status: 1,
            seatCount: 1,
          },
        },
      )
      .toArray(),
  ]);

  const userMap = new Map<string, PaymentUserSummary>(
    users.map((u) => [
      String(u._id),
      {
        name: u.name,
        email: u.email,
      },
    ]),
  );

  const bookingMap = new Map<string, PaymentBookingSummary>(
    bookings.map((b) => [
      String(b._id),
      {
        pnr: b.pnr ?? null,
        trainNumber: b.trainNumber,
        trainName: b.trainName,
        journeyDate: b.journeyDate,
        fromStationName: b.fromStation?.name ?? "—",
        toStationName: b.toStation?.name ?? "—",
        status: b.status,
        seatCount: b.seatCount,
      },
    ]),
  );

  return {
    payments: payments.map((payment) => ({
      id: String(payment._id),
      bookingId: String(payment.bookingId),
      userId: String(payment.userId),
      provider: payment.provider,
      providerTransactionId: payment.providerTransactionId,
      ...(payment.providerValidationId
        ? { providerValidationId: payment.providerValidationId }
        : {}),
      status: payment.status,
      amount: payment.amount,
      currency: payment.currency,
      ...(payment.bankTransactionId
        ? { bankTransactionId: payment.bankTransactionId }
        : {}),
      ...(payment.cardType ? { cardType: payment.cardType } : {}),
      ...(payment.paidAt ? { paidAt: payment.paidAt.toISOString() } : {}),
      createdAt: payment.createdAt.toISOString(),
      updatedAt: payment.updatedAt.toISOString(),
      user: userMap.get(String(payment.userId)) ?? null,
      booking: bookingMap.get(String(payment.bookingId)) ?? null,
    })),
    pagination,
  };
};

// SSLCommerz থেকে পাওয়া val_id যাচাই করে ট্রানজ্যাকশনের ভেতর বুকিং কনফার্ম ও পেমেন্ট সেভ করা হচ্ছে
const verifyAndCompletePayment = async (
  valId: string,
): Promise<VerifiedPaymentResult> => {
  const validationRes = await getSSLCz().validate({ val_id: valId });

  // ১. গেটওয়ে স্ট্যাটাস VALID বা VALIDATED না হলে পেমেন্ট গ্রহণযোগ্য নয়
  const isStatusValid =
    validationRes.status === "VALID" || validationRes.status === "VALIDATED";

  // ২. ট্রানজেকশন আইডি ও পজিটিভ অ্যামাউন্ট থাকা বাধ্যতামূলক
  const hasTransactionDetails =
    Boolean(validationRes.tran_id) && Number(validationRes.amount) > 0;

  if (!isStatusValid || !hasTransactionDetails) {
    throw new PaymentValidationError("invalid_payment");
  }

  // ৩. value_a থেকে পাঠানো bookingId যাচাই করা হচ্ছে
  const bookingId =
    typeof validationRes.value_a === "string" ? validationRes.value_a : "";
  if (!bookingId || !ObjectId.isValid(bookingId)) {
    throw new PaymentValidationError("missing_booking");
  }

  const tranId = String(validationRes.tran_id);
  const resolvedValId = String(validationRes.val_id ?? valId);
  const paidAmount = Number(validationRes.amount);

  // ৪. মাল্টি-ডকুমেন্ট ট্রানজ্যাকশনের ভেতর বুকিং কনফার্ম ও পেমেন্ট রেকর্ড আপসার্ট করা হচ্ছে
  await withMongoTransaction(async (session) => {
    const booking = await bookingCollection.findOne(
      { _id: new ObjectId(bookingId) },
      { session },
    );

    if (!booking) {
      throw new PaymentValidationError("booking_not_found");
    }

    // Zero Client Trust: গেটওয়ের পরিশোধিত টাকা বুকিংয়ের মোট ভাড়ার কম হতে পারবে না
    if (paidAmount < booking.fareBreakdown.totalFare) {
      throw new PaymentValidationError("amount_mismatch");
    }

    const now = new Date();
    await bookingCollection.updateOne(
      { _id: booking._id },
      {
        $set: {
          status: "CONFIRMED",
          paymentStatus: "PAID",
          updatedAt: now,
        },
        // পেমেন্ট সম্পন্ন হওয়ায় TTL লক এক্সপায়ার ফিল্ডটি মুছে ফেলা হচ্ছে
        $unset: { lockExpiresAt: "" },
      },
      { session },
    );

    await paymentCollection.updateOne(
      { providerTransactionId: tranId },
      {
        $set: {
          bookingId: booking._id,
          userId: booking.userId,
          provider: "SSLCOMMERZ",
          providerTransactionId: tranId,
          providerValidationId: resolvedValId,
          status: "PAID",
          amount: paidAmount,
          currency: "BDT",
          bankTransactionId: validationRes.bank_tran_id
            ? String(validationRes.bank_tran_id)
            : undefined,
          cardType: validationRes.card_type
            ? String(validationRes.card_type)
            : undefined,
          paidAt: now,
          updatedAt: now,
        },
        $setOnInsert: { createdAt: now },
      },
      { upsert: true, session },
    );
  });

  return {
    tranId,
    valId: resolvedValId,
    amount: String(validationRes.amount),
    bookingId,
  };
};

// পেমেন্ট ব্যর্থ বা বাতিল হলে লগিং ও অসম্পন্ন পেমেন্ট রেকর্ড পরিচ্ছন্নভাবে আপডেট করা হচ্ছে
const handleFailedPayment = async (
  tranId?: string,
  bookingId?: string,
): Promise<void> => {
  console.warn("SSLCommerz payment failed or cancelled:", {
    tranId,
    bookingId,
  });

  if (!tranId) {
    return;
  }

  // আগে থেকেই PAID হয়ে থাকা রেকর্ড যেন কখনোই FAILED না হয়ে যায়, সেই শর্তে আপডেট করা হচ্ছে
  await paymentCollection.updateOne(
    { providerTransactionId: tranId, status: { $ne: "PAID" } },
    {
      $set: {
        status: "FAILED",
        updatedAt: new Date(),
      },
    },
  );
};

export default {
  loadAllPayments,
  verifyAndCompletePayment,
  handleFailedPayment,
};
