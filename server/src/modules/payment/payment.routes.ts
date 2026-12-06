import { randomUUID } from "node:crypto";
import { Router, type Request, type Response } from "express";
import { ObjectId } from "mongodb";
import { bookingCollection } from "../booking/booking.model.ts";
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
  const totalAmount = booking.fareBreakdown.totalFare;
  // প্রতিটি API কলের জন্য ডায়নামিক ও ইউনিক ট্রানজেকশন আইডি তৈরি করা হচ্ছে
  const tranId = `BDT-${bookingId.slice(-6)}-${randomUUID().slice(0, 8)}`;

  console.log("POST /api/v1/payments/init:", {
    bookingId,
    tranId,
    totalAmount,
  });

  const data: SslCommerzInitPayload = {
    total_amount: totalAmount,
    currency: "BDT",
    tran_id: tranId, // use unique tran_id for each api call
    success_url: "http://localhost:3000/payment/success",
    fail_url: "http://localhost:3000/payment/fail",
    cancel_url: "http://localhost:3000/payment/cancel",
    ipn_url: "http://localhost:3000/ipn",
    shipping_method: "Courier",
    product_name: "Computer.",
    product_category: "Electronic",
    product_profile: "general",
    cus_name: "Customer Name",
    cus_email: "customer@example.com",
    cus_add1: "Dhaka",
    cus_add2: "Dhaka",
    cus_city: "Dhaka",
    cus_state: "Dhaka",
    cus_postcode: "1000",
    cus_country: "Bangladesh",
    cus_phone: "01711111111",
    cus_fax: "01711111111",
    ship_name: "Customer Name",
    ship_add1: "Dhaka",
    ship_add2: "Dhaka",
    ship_city: "Dhaka",
    ship_state: "Dhaka",
    ship_postcode: 1000,
    ship_country: "Bangladesh",
  };

  const sslcz = new SSLCommerzPayment(
    process.env.SSL_COMMERZ_ID,
    process.env.SSL_COMMERZ_PASS,
    process.env.SSL_COMMERZ_IS_LIVE === "true",
  );

  try {
    const apiResponse: SslCommerzInitResponse = await sslcz.init(data);
    // Redirect the user to payment gateway
    const gatewayPageURL = apiResponse.GatewayPageURL;
    console.log("Redirecting to: ", gatewayPageURL);

    res.send({
      success: false,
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
