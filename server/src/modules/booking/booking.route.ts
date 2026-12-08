import { Router } from "express";
import bookingController from "./booking.controller.ts";
import { bookingCollection } from "./booking.model.ts";

export const bookingRouter = Router();

// এগ্রিগেশন Practice করার জন্য শুধু এটা বানানো হল।
bookingRouter.get("/agg", async (req, res) => {
  // এখানে পাইপলাইন একটি আলাদা ভ্যারিয়েবলে ডিক্লিয়ার করা হল।
  const pipeline = [
    {
      $match: {
        status: "CONFIRMED",
      },
    },
    {
      $project: {
        trainName: 1,
        trainNumber: 1,
        coachName: 1,
        classType: 1,
      },
    },
  ];

  //   এখানে এগ্রিগেশন পাইপলাইন এক্সিকিউট করা হল।
  const result = await bookingCollection.aggregate(pipeline).toArray();

  //   const result = await bookingCollection.find().toArray();
  res.send(result);
});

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
