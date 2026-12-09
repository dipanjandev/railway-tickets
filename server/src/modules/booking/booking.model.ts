import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";
import type { FareBreakdown } from "../../utils/fare-calculator.ts";
import type { ClassType, SeatType } from "../train/train.model.ts";

// docs/SCHEMA_AND_API.md Section 1.5 অনুযায়ী বুকিংয়ের মূল স্ট্যাটাস এনাম
export type BookingStatus = "LOCKED" | "CONFIRMED" | "CANCELLED";

// পেমেন্ট সম্পন্ন হওয়ার আগে আনপেইড অবস্থা ট্র্যাক করার স্ট্যাটাস এনাম
export type BookingPaymentStatus =
  | "UNPAID"
  | "PAID"
  | "FAILED"
  | "CANCELLED"
  | "REFUNDED";

// প্রতিটি যাত্রী ও তার বরাদ্দকৃত সিটের তথ্য (সার্ভার-ক্যালকুলেটেড মূল ভাড়াসহ)
export interface BookingPassenger {
  name: string;
  coachName: string;
  classType: ClassType;
  seatNumber: string;
  seatType: SeatType;
  baseFare: number;
}

// প্রদর্শনের সুবিধার্থে সংরক্ষিত স্টেশন সারসংক্ষেপ
export interface BookingStationSnapshot {
  stationId: ObjectId;
  name: string;
  code: string;
  city: string;
}

// Bookings কালেকশনের মূল ডকুমেন্ট টাইপ (docs/SCHEMA_AND_API.md Section 1.5 অনুযায়ী)
export interface IBooking {
  _id?: ObjectId;
  pnr?: string;
  userId: ObjectId;
  scheduleId?: ObjectId;
  trainId: ObjectId;
  trainNumber: string;
  trainName: string;
  journeyDate: string;
  fromStationId: ObjectId;
  toStationId: ObjectId;
  fromStation: BookingStationSnapshot;
  toStation: BookingStationSnapshot;
  fromOrder: number;
  toOrder: number;
  coachName: string;
  classType: ClassType;
  seatNumbers: string[];
  seatKeys: string[];
  seatCount: number;
  passengers: BookingPassenger[];
  fareBreakdown: FareBreakdown;
  status: BookingStatus;
  paymentStatus: BookingPaymentStatus;
  lockExpiresAt?: Date;
  paymentRef?: string;
  qrToken?: string;
  cancelledAt?: Date;
  refundAmount?: number;
  createdAt: Date;
  updatedAt: Date;
}

export const bookingCollection = db.collection<IBooking>("bookings");

let indexesInitializedPromise: Promise<void> | null = null;

/**
 * docs/SCHEMA_AND_API.md Section 1.5 অনুযায়ী Bookings কালেকশনের প্রয়োজনীয় ইনডেক্সগুলো তৈরি করে।
 * একই অ্যাপ্লিকেশন সেশনে বারবার কল এড়াতে প্রমিজ ক্যাশ করা হয়েছে।
 */
export async function ensureBookingIndexes(): Promise<void> {
  if (!indexesInitializedPromise) {
    indexesInitializedPromise = Promise.all([
      // ১. ৫ মিনিট মেয়াদ শেষ হলে আনপেইড LOCKED বুকিং অটো-রিলিজ করার MongoDB TTL ইনডেক্স
      bookingCollection.createIndex(
        { lockExpiresAt: 1 },
        {
          expireAfterSeconds: 0,
          partialFilterExpression: { status: "LOCKED" },
          name: "ttl_unpaid_booking_lock",
        }
      ),
      // ২. সেগমেন্ট ওভারল্যাপ ও লাইভ সিট লুকআপ দ্রুত করার কম্পাউন্ড ইনডেক্স
      bookingCollection.createIndex(
        {
          trainId: 1,
          journeyDate: 1,
          status: 1,
          seatKeys: 1,
          fromOrder: 1,
          toOrder: 1,
        },
        { name: "idx_booking_segment_overlap" }
      ),
      // ৩. প্রতি ট্রিপে একজন যাত্রীর সর্বোচ্চ ৪ সিটের সীমা দ্রুত গণনার ইনডেক্স
      bookingCollection.createIndex(
        { trainId: 1, journeyDate: 1, userId: 1, status: 1 },
        { name: "idx_booking_user_trip_limit" }
      ),
      // ৪. কনফার্মড টিকিটের PNR ইউনিক রাখার Partial Unique ইনডেক্স
      bookingCollection.createIndex(
        { pnr: 1 },
        {
          unique: true,
          partialFilterExpression: { pnr: { $exists: true, $type: "string" } },
          name: "uniq_booking_pnr",
        }
      ),
      // ৫. যাত্রীর নিজের বুকিং ইতিহাস দ্রুত লোড করার ইনডেক্স
      bookingCollection.createIndex(
        { userId: 1, createdAt: -1 },
        { name: "idx_booking_user_history" }
      ),
      // ৬. নির্দিষ্ট ট্রেনের সব বুকিং অপারেটর/অ্যাডমিনের জন্য দ্রুত লোড করার ইনডেক্স
      bookingCollection.createIndex(
        { trainId: 1, createdAt: -1 },
        { name: "idx_booking_train_history" }
      ),
      // ৭. অ্যাডমিন ড্যাশবোর্ড অ্যানালিটিক্স ($match ও $facet) দ্রুত চালানোর ইনডেক্স
      bookingCollection.createIndex(
        { status: 1, createdAt: -1 },
        { name: "idx_booking_status_created" }
      ),
    ])
      .then(() => undefined)
      .catch((error: unknown) => {
        // ইনডেক্স তৈরিতে সাময়িক সমস্যা হলে পরের রিকোয়েস্টে আবার চেষ্টা করার সুযোগ রাখছি
        indexesInitializedPromise = null;
        throw error;
      });
  }

  return indexesInitializedPromise;
}
