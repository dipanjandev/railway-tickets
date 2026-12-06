import { randomUUID } from "node:crypto";
import { Router, type Request, type Response } from "express";
import { ObjectId } from "mongodb";
import { withMongoTransaction } from "../../config/db.ts";
import { bookingCollection } from "../booking/booking.model.ts";
import { paymentCollection } from "./payment.model.ts";
import paymentControler from "./payment.controler.ts";
import SSLCommerzPayment, {
  type SslCommerzInitPayload,
  type SslCommerzInitResponse,
} from "sslcommerz-lts";
import "dotenv/config";

interface PaymentInitPassengerPayload {
  name: string;
  coachName: string;
  seatNumber: string;
  seatType: string;
}

interface PaymentInitStationPayload {
  id: string;
  name: string;
  code: string;
  city: string;
}

interface PaymentInitRequestBody {
  bookingId: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  trainId: string;
  trainNumber: string;
  trainName: string;
  journeyDate: string;
  fromStation: PaymentInitStationPayload;
  toStation: PaymentInitStationPayload;
  coachName: string;
  classType: string;
  seatNumbers: string[];
  seatCount: number;
  passengers: PaymentInitPassengerPayload[];
}

export const paymentRouter = Router();

paymentRouter.get("/", paymentControler.getAllPayments);

const getSSLCz = () => {
  const sslcz = new SSLCommerzPayment(
    process.env.SSL_COMMERZ_ID,
    process.env.SSL_COMMERZ_PASS,
    process.env.SSL_COMMERZ_IS_LIVE === "true",
  );
  return sslcz;
};

// ক্লায়েন্ট সাইড থেকে POST বডিতে আসা bookingId দিয়ে ডেটাবেস থেকে বুকিং বের করে মোট ভাড়া ও ইউনিক tran_id তৈরি করে SSLCommerz সেশন শুরু করা হচ্ছে
paymentRouter.post("/init", async (req: Request, res: Response) => {
  const { bookingId } = req.body as Partial<PaymentInitRequestBody>;

  if (!bookingId || !ObjectId.isValid(bookingId)) {
    res.status(400).json({
      success: false,
      message: "Valid bookingId is required.",
    });
    return;
  }

  const booking = await bookingCollection.findOne({
    _id: new ObjectId(bookingId),
  });

  if (!booking) {
    res.status(404).json({
      success: false,
      message: "Booking not found.",
    });
    return;
  }

  // লক মেয়াদোত্তীর্ণ বা আনপেইড অবস্থায় না থাকলে পেমেন্ট শুরু করা যাবে না
  const isLockExpired =
    booking.lockExpiresAt !== undefined && booking.lockExpiresAt <= new Date();

  if (
    booking.status !== "LOCKED" ||
    booking.paymentStatus !== "UNPAID" ||
    isLockExpired
  ) {
    res.status(409).json({
      success: false,
      message: "Booking is no longer payable or seat lock has expired.",
    });
    return;
  }

  // সার্ভার-সংরক্ষিত fareBreakdown থেকেই আসল total_amount নেওয়া হচ্ছে (Zero Client Trust)
  const totalAmount = Math.round(booking.fareBreakdown.totalFare);
  // প্রতিটি API কলের জন্য ডায়নামিক ও ইউনিক ট্রানজেকশন আইডি তৈরি করা হচ্ছে
  const tranId = `BDT-${bookingId.slice(-6)}-${randomUUID().slice(0, 8)}`;

  // বুকিং ও রিকোয়েস্ট বডি থেকে প্রয়োজনীয় কাস্টমার ও টিকিট তথ্য নেওয়া হচ্ছে
  const customerName =
    req.body.customerName?.trim() || booking.passengers[0]?.name || "Passenger";
  const customerEmail =
    req.body.customerEmail?.trim() || "passenger@railsheba.com";
  const productName = `${booking.trainName} (${booking.trainNumber}) - ${booking.fromStation.name} to ${booking.toStation.name}`;

  // console.log("POST /api/v1/payments/init:", {
  //   bookingId,
  //   tranId,
  //   totalAmount,
  // });

  const data: SslCommerzInitPayload = {
    total_amount: totalAmount,
    currency: "BDT",
    tran_id: tranId, // use unique tran_id for each api call
    success_url: `${process.env.SERVER_HOST_URL}/api/v1/payments/success`,
    fail_url: `${process.env.SERVER_HOST_URL}/api/v1/payments/fail`,
    cancel_url: `${process.env.SERVER_HOST_URL}/api/v1/payments/cancel`,
    ipn_url: "http://localhost:3000/ipn",
    shipping_method: "NO",
    product_name: productName,
    product_category: "Railway Ticket",
    product_profile: "general",
    cus_name: customerName,
    cus_email: customerEmail,
    cus_add1: booking.fromStation.name || "Dhaka",
    cus_add2: booking.fromStation.city || "Dhaka",
    cus_city: booking.fromStation.city || "Dhaka",
    cus_state: booking.fromStation.city || "Dhaka",
    cus_postcode: "1000",
    cus_country: "Bangladesh",
    cus_phone: "",
    cus_fax: "",
    ship_name: customerName,
    ship_add1: booking.toStation.name || "Dhaka",
    ship_add2: booking.toStation.city || "Dhaka",
    ship_city: booking.toStation.city || "Dhaka",
    ship_state: booking.toStation.city || "Dhaka",
    ship_postcode: 1000,
    ship_country: "Bangladesh",
    value_a: bookingId, // /success-এ bookingId চেনার জন্য পাঠানো হলো
  };

  try {
    //getSSLCz কল হল এখানে।
    const apiResponse: SslCommerzInitResponse = await getSSLCz().init(data);
    // Redirect the user to payment gateway
    const gatewayPageURL = apiResponse.GatewayPageURL;
    console.log("Redirecting to: ", gatewayPageURL);

    res.send({
      success: true,
      url: gatewayPageURL,
    });
  } catch (error: unknown) {
    console.error("POST /api/v1/payments/init failed:", error);
    res.status(500).json({
      success: false,
      message: "Failed to initiate SSLCommerz payment session.",
    });
  }
});

paymentRouter.post("/success", async (req, res) => {
  const clientHost = process.env.CLIENT_HOST_URL;

  try {
    const { val_id } = req.body as { val_id?: string };

    // ১. val_id না থাকলে গেটওয়ে ভ্যালিডেশন সম্ভব নয়, তাই সরাসরি fail-এ রিডাইরেক্ট
    if (!val_id || typeof val_id !== "string") {
      return res.redirect(`${clientHost}/payment/fail?reason=missing_val_id`);
    }

    const validationData = {
      val_id,
    };

    const validationRes = await getSSLCz().validate(validationData);

    // ২. SSLCommerz সার্ভার থেকে স্ট্যাটাস VALID বা VALIDATED না এলে পেমেন্ট গ্রহণযোগ্য নয়
    const isStatusValid =
      validationRes.status === "VALID" || validationRes.status === "VALIDATED";

    // ৩. tran_id ও amount গেটওয়ে রেসপন্সে অবশ্যই থাকতে হবে (ভবিষ্যতে DB মিলিয়ে নেওয়ার জন্য)
    const hasTransactionDetails =
      Boolean(validationRes.tran_id) && Number(validationRes.amount) > 0;

    if (!isStatusValid || !hasTransactionDetails) {
      return res.redirect(`${clientHost}/payment/fail?reason=invalid_payment`);
    }

    const bookingId =
      typeof validationRes.value_a === "string" ? validationRes.value_a : "";
    if (!bookingId || !ObjectId.isValid(bookingId)) {
      return res.redirect(`${clientHost}/payment/fail?reason=missing_booking`);
    }

    // ৪. ট্রানজ্যাকশনের ভেতর বুকিং কনফার্ম ও পেমেন্ট রেকর্ড সেভ করা হচ্ছে
    await withMongoTransaction(async (session) => {
      const booking = await bookingCollection.findOne(
        { _id: new ObjectId(bookingId) },
        { session },
      );

      if (!booking) {
        throw new Error("Booking not found");
      }

      // গেটওয়ে অ্যামাউন্ট বুকিংয়ের মোট ভাড়ার কম হলে কনফার্ম করা যাবে না
      if (Number(validationRes.amount) < booking.fareBreakdown.totalFare) {
        throw new Error("Amount mismatch");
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
        },
        { session },
      );

      await paymentCollection.updateOne(
        { providerTransactionId: String(validationRes.tran_id) },
        {
          $set: {
            bookingId: booking._id,
            userId: booking.userId,
            provider: "SSLCOMMERZ",
            providerTransactionId: String(validationRes.tran_id),
            providerValidationId: String(validationRes.val_id ?? val_id),
            status: "PAID",
            amount: Number(validationRes.amount),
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

    // ৫. ক্লায়েন্ট সাইডে দেখানো ও রিসিট/ভেরিফিকেশনের জন্য tran_id, val_id ও amount পাঠানো হলো
    const params = new URLSearchParams({
      tran_id: String(validationRes.tran_id),
      val_id: String(validationRes.val_id ?? val_id),
      amount: String(validationRes.amount),
    });

    return res.redirect(`${clientHost}/payment/success?${params.toString()}`);
  } catch (error) {
    console.error("Payment validation error:", error);
    return res.redirect(`${clientHost}/payment/fail?reason=validation_error`);
  }
});
