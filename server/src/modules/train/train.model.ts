import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

export type ClassType = "SHOVON_CHAIR" | "SNIGDHA" | "AC_B";
export type SeatType = "WINDOW" | "AISLE" | "BERTH";

export interface RouteStop {
  stationId: ObjectId;
  stopOrder: number;
  arrivalTimeOffsetMins: number | null;
  departureTimeOffsetMins: number | null;
  distanceFromOrigin: number;
}

export interface SeatConfig {
  seatNumber: string;
  row: number;
  col: number;
  seatType: SeatType;
}

export interface CoachConfig {
  coachName: string;
  classType: ClassType;
  totalSeats: number;
  seats: SeatConfig[];
}

export interface FareRule {
  ratePerKm: number;
  minimumFare: number;
}

export interface ITrain {
  _id?: ObjectId;
  trainNumber: string;
  name: string;
  routeStops: RouteStop[];
  coaches: CoachConfig[];
  fareConfig: Record<ClassType, FareRule>;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// এখানে একটি ট্রেনের কালেকশন বানানো হল।
export const trainCollection = db.collection<ITrain>("trains");
