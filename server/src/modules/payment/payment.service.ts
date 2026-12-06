import { ObjectId } from "mongodb";
import SSLCommerzPayment from "sslcommerz-lts";
import "dotenv/config";
import { withMongoTransaction } from "../../config/db.ts";
import { bookingCollection } from "../booking/booking.model.ts";
import { paymentCollection } from "./payment.model.ts";

// ভ্যালিডেশন ব্যর্থতার কারণ কন্ট্রোলারে পাঠানোর জন্য কাস্টম এরর ক্লাস
export class PaymentValidationError extends Error {
  public readonly reason: string;

  constructor(reason: string, message?: string) {
    super(message ?? reason);
    this.name = "PaymentValidationError";
    this.reason = reason;
  }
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

const loadAllPayments = async () => {
  const cursor = paymentCollection.find();
  const result = await cursor.toArray();
  return result;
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
