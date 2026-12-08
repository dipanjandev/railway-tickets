import { ObjectId } from "mongodb";
import { z } from "zod";
import { MAX_SEATS_PER_TRIP } from "./booking.service.ts";

// বৈধ MongoDB ObjectId স্ট্রিং যাচাইয়ের পুনর্ব্যবহারযোগ্য স্কিমা
const objectIdSchema = z
  .string()
  .trim()
  .refine((val) => ObjectId.isValid(val), "Invalid MongoDB ObjectId.");

// প্রতিটি যাত্রী ও তার নির্বাচিত সিটের ইনপুট স্কিমা
const bookingPassengerInputSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Passenger name must be at least 2 characters.")
      .max(100, "Passenger name cannot exceed 100 characters."),
    coachName: z.string().trim().min(1, "Coach name is required."),
    seatNumber: z.string().trim().min(1, "Seat number is required."),
  })
  .strict();

// নতুন আনপেইড বুকিং সেভ করার রিকোয়েস্ট বডি স্কিমা
// .strict() ব্যবহার করা হয়েছে যাতে ক্লায়েন্ট থেকে fare, price, amount বা status পাঠানো না যায় (Zero Client Trust)
export const createBookingBodySchema = z
  .object({
    trainId: objectIdSchema.optional(),
    scheduleId: objectIdSchema.optional(),
    journeyDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "journeyDate must be in YYYY-MM-DD format.")
      .optional(),
    fromStationId: objectIdSchema.optional(),
    toStationId: objectIdSchema.optional(),
    fromOrder: z.number().int().min(1).optional(),
    toOrder: z.number().int().min(1).optional(),
    coachName: z.string().trim().min(1).optional(),
    seatNumbers: z
      .array(z.string().trim().min(1))
      .min(1, "At least 1 seat must be selected.")
      .max(
        MAX_SEATS_PER_TRIP,
        `At most ${MAX_SEATS_PER_TRIP} seats are allowed per booking.`
      )
      .optional(),
    passengers: z
      .array(bookingPassengerInputSchema)
      .min(1, "At least 1 passenger is required.")
      .max(
        MAX_SEATS_PER_TRIP,
        `At most ${MAX_SEATS_PER_TRIP} passengers are allowed per booking.`
      )
      .optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    // trainId অথবা scheduleId যেকোনো একটি থাকা বাধ্যতামূলক
    if (!data.trainId && !data.scheduleId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Either trainId or scheduleId must be provided.",
        path: ["trainId"],
      });
    }

    // scheduleId না থাকলে সরাসরি trainId + journeyDate দিতে হবে
    if (!data.scheduleId && !data.journeyDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "journeyDate is required when scheduleId is not provided.",
        path: ["journeyDate"],
      });
    }

    // যাত্রা শুরুর ও গন্তব্য স্টেশন (stationId অথবা stopOrder জুটি) যাচাই
    const hasStationPair = Boolean(data.fromStationId && data.toStationId);
    const hasOrderPair =
      data.fromOrder !== undefined && data.toOrder !== undefined;

    if (!hasStationPair && !hasOrderPair) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "Provide either (fromStationId and toStationId) or (fromOrder and toOrder).",
        path: ["fromStationId"],
      });
    }

    if (
      data.fromStationId &&
      data.toStationId &&
      data.fromStationId === data.toStationId
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "fromStationId and toStationId cannot be the same station.",
        path: ["toStationId"],
      });
    }

    if (
      data.fromOrder !== undefined &&
      data.toOrder !== undefined &&
      data.fromOrder >= data.toOrder
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "toOrder must be greater than fromOrder.",
        path: ["toOrder"],
      });
    }

    // যাত্রী-ভিত্তিক তালিকা (passengers) অথবা কোচ+সিট জুটি (coachName + seatNumbers) যাচাই
    const hasPassengers = Boolean(data.passengers && data.passengers.length > 0);
    const hasLegacySeatPair = Boolean(
      data.coachName && data.seatNumbers && data.seatNumbers.length > 0
    );

    if (!hasPassengers && !hasLegacySeatPair) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "Provide either passengers array or both coachName and seatNumbers.",
        path: ["passengers"],
      });
    }
  });

// নিজের বুকিং তালিকা ফিল্টার করার কুয়েরি স্কিমা
export const listBookingsQuerySchema = z.object({
  status: z.enum(["LOCKED", "CONFIRMED", "CANCELLED"]).optional(),
  paymentStatus: z
    .enum(["UNPAID", "PAID", "FAILED", "CANCELLED", "REFUNDED"])
    .optional(),
});

// অপারেটর/অ্যাডমিনের নির্দিষ্ট ট্রেনের বুকিং ফিল্টার করার কুয়েরি স্কিমা
export const listTrainBookingsQuerySchema = listBookingsQuerySchema.extend({
  journeyDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "journeyDate must be in YYYY-MM-DD format.")
    .optional(),
});

export type CreateBookingBodyInput = z.infer<typeof createBookingBodySchema>;
export type ListBookingsQueryInput = z.infer<typeof listBookingsQuerySchema>;
export type ListTrainBookingsQueryInput = z.infer<
  typeof listTrainBookingsQuerySchema
>;
