import { randomUUID } from "node:crypto";
import { Router, type Request, type Response } from "express";
import { ObjectId } from "mongodb";
import { requireRole } from "../../middleware/auth.middleware.ts";
import { bookingCollection } from "../booking/booking.model.ts";
import paymentControler from "./payment.controler.ts";
import { getSSLCz } from "./payment.service.ts";
import {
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

// অ্যাডমিন/অপারেটর সব পেমেন্ট এবং সাধারণ যাত্রী কেবল নিজের পেমেন্ট তালিকা দেখতে পারবেন
paymentRouter.get(
  "/",
  requireRole(["admin", "operator", "user"]),
  paymentControler.getAllPayments,
);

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

  const data: SslCommerzInitPayload = {
    total_amount: totalAmount,
    currency: "BDT",
    tran_id: tranId, // use unique tran_id for each api call
    success_url: `${process.env.SERVER_HOST_URL}/api/v1/payments/success`,
    fail_url: `${process.env.SERVER_HOST_URL}/api/v1/payments/fail`,
    cancel_url: `${process.env.SERVER_HOST_URL}/api/v1/payments/cancel`,
    ipn_url: `${process.env.SERVER_HOST_URL}/api/v1/payments/ipn`,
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
    cus_phone: "01700000000",
    cus_fax: "",
    ship_name: customerName,
    ship_add1: booking.toStation.name || "Dhaka",
    ship_add2: booking.toStation.city || "Dhaka",
    ship_city: booking.toStation.city || "Dhaka",
    ship_state: booking.toStation.city || "Dhaka",
    ship_postcode: 1000,
    ship_country: "Bangladesh",
    value_a: bookingId, // /success ও /ipn-এ bookingId চেনার জন্য পাঠানো হলো
  };

  try {
    // getSSLCz কল করে গেটওয়ে পেজের URL নেওয়া হচ্ছে
    const apiResponse: SslCommerzInitResponse = await getSSLCz().init(data);
    const gatewayPageURL =
      typeof apiResponse?.GatewayPageURL === "string"
        ? apiResponse.GatewayPageURL.trim()
        : "";

    // sslcommerz-lts অনেক সময় নেটওয়ার্ক এরর throw না করে Error অবজেক্ট বা failedreason রিটার্ন করে; তাই URL না থাকলে 502 পাঠানো হচ্ছে
    if (!gatewayPageURL) {
      console.error("SSLCommerz init failed without GatewayPageURL:", apiResponse);

      const gatewayErrorMessage =
        apiResponse instanceof Error
          ? "SSLCommerz payment gateway is currently unreachable. Please try again later."
          : typeof apiResponse?.failedreason === "string" &&
              apiResponse.failedreason.trim().length > 0
            ? `SSLCommerz gateway error: ${apiResponse.failedreason.trim()}`
            : "SSLCommerz payment gateway did not return a checkout URL.";

      res.status(502).json({
        success: false,
        message: gatewayErrorMessage,
      });
      return;
    }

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

// SSLCommerz কলব্যাক রাউটগুলো কন্ট্রোলারে ডেলিগেট করা হয়েছে
paymentRouter.post("/success", paymentControler.completePayment);
paymentRouter.post("/fail", paymentControler.failPayment);
paymentRouter.post("/cancel", paymentControler.failPayment);
paymentRouter.post("/ipn", paymentControler.completePayment);
