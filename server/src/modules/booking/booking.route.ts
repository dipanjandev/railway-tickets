import { Router } from "express";
import bookingController from "./booking.controller.ts";

export const bookingRouter = Router();

// নতুন আনপেইড বুকিং সেভ করা (ডিফল্ট POST / এবং blueprint অ্যালিয়াস POST /lock)
bookingRouter.post("/", bookingController.createBooking);
bookingRouter.post("/lock", bookingController.createBooking);

// প্রমাণিত ইউজারের নিজের বুকিং তালিকা দেখা
bookingRouter.get("/", bookingController.getMyBookings);
bookingRouter.get("/my-bookings", bookingController.getMyBookings);
bookingRouter.get("/my-tickets", bookingController.getMyBookings);

// নির্দিষ্ট একটি ট্রেনের সব বুকিং তালিকা দেখা (শুধুমাত্র operator ও admin অনুমোদিত; /:id এর আগে রাখা জরুরি)
bookingRouter.get("/train/:trainId", bookingController.getBookingsByTrainId);

// নির্দিষ্ট একটি বুকিংয়ের তথ্য দেখা
bookingRouter.get("/:id", bookingController.getBookingById);
