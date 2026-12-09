import { Router } from "express";
import bookingController from "./booking.controller.ts";
import { bookingCollection } from "./booking.model.ts";

export const bookingRouter = Router();

// এগ্রিগেশন Practice করার জন্য শুধু এটা বানানো হল।
bookingRouter.get("/agg", async (req, res) => {
  // এখানে পাইপলাইন একটি আলাদা ভ্যারিয়েবলে ডিক্লিয়ার করা হল।
  // const pipeline = [
  //   // {
  //   //   $match: {
  //   //     status: "CONFIRMED",
  //   //   },
  //   // },
  //   {
  //     $project: {
  //       trainName: 1,
  //       trainNumber: 1,
  //       coachName: 1,
  //       classType: 1,
  //       createdAt: 1,
  //     },
  //   },
  //   {
  //     $sort: {
  //       createdAt: -1,
  //     },
  //   },
  //   {
  //     $limit: 6,
  //   },
  //   {
  //     $skip: 1,
  //   },
  // ];

  // const pipeline = [
  //   {
  //     $group: {
  //       _id: "$trainNumber",
  //       trainNameHere: {
  //         $first: "$trainName",
  //       },
  //       totalBookingStatus: {
  //         $sum: 1,
  //       },
  //       totalTicketsSold: {
  //         $sum: "$seatCount",
  //       },
  //       totalRevenue: {
  //         $sum: "$fareBreakdown.totalFare",
  //       },
  //     },
  //   },
  // ];

  // const pipeline = [
  //   {
  //     $lookup: {
  //       from: "user",
  //       localField: "userId",
  //       // আমার ডাটাবেজ এর মধ্যে ডাটা ObjectId হিসেবে থাকার কারণে আমাকে এখানে আর $addFields করে $toObjectId আর করার দরকার হয় নাই।
  //       foreignField: "_id",
  //       as: "user",
  //     },
  //   },
  // ];

  const pipeline = [
    {
      $lookup: {
        from: "user",
        localField: "userId",
        foreignField: "_id",
        as: "userDetails",
      },
    },
    {
      $lookup: {
        from: "trains",
        localField: "trainId",
        foreignField: "_id",
        as: "train",
      },
    },

    //এরে অফ অবজেক্ট থেকে অবজেক্ট করা হল।
    {
      $unwind: "$train",
    },

    // $unwind করে এখানে এরে অফ অবজেক্ট থেকে একটি নরমাল অবজেক্ট এ কনভার্ট করা হল।
    {
      $unwind: "$userDetails",
    },
    {
      $project: {
        userId: 1,
        userName: "$userDetails.name",
        trainId: 1,
        trainNumber: 1,
        journeyDate: 1,
        fromStationId: 1,
        toStationId: 1,
        fromStation: 1,
        toStation: 1,
        fromOrder: 1,
        toOrder: 1,
        coachName: 1,
        classType: 1,
        seatNumbers: 1,
        seatKeys: 1,
        seatCount: 1,
        passengers: 1,
        fareBreakdown: 1,
        status: 1,
        paymentStatus: 1,
        lockExpiresAt: 1,
        createdAt: 1,
        updatedAt: 1,
        trainName: "$train.name",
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
