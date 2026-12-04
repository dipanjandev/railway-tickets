import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";
import { trainCollection, type ITrain, type RouteStop } from "./train.model.ts";

// স্টেশন কালেকশনের ডকুমেন্ট টাইপ (docs/SCHEMA_AND_API.md অনুযায়ী)
interface StationDoc {
  _id?: ObjectId;
  name: string;
  code: string;
  city: string;
  distanceFromOrigin: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const stationCollection = db.collection<StationDoc>("stations");

export class TrainServiceError extends Error {
  statusCode: number;
  code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

// ট্রেন CRUD অপারেশন চালানোর জন্য অনুমোদিত রোল (শুধুমাত্র operator ও admin)
export interface TrainActor {
  userId: string;
  role: "operator" | "admin";
}

export interface RouteStopInput {
  stationId?: ObjectId | undefined;
  stationCode?: string | undefined;
  stationName?: string | undefined;
  stopOrder: number;
  arrivalTimeOffsetMins: number | null;
  departureTimeOffsetMins: number | null;
  distanceFromOrigin: number;
}

export type CreateTrainInput = Omit<
  ITrain,
  | "_id"
  | "routeStops"
  | "createdBy"
  | "createdByRole"
  | "isActive"
  | "createdAt"
  | "updatedAt"
> & {
  routeStops: RouteStopInput[];
};

export type UpdateTrainInput = Partial<CreateTrainInput> & {
  isActive?: boolean | undefined;
};

// স্টেশনের কোড দিয়ে ডেটাবেজ থেকে আসল stationId খুঁজে বের করা অথবা নতুন স্টেশন তৈরি করা
async function resolveRouteStops(stops: RouteStopInput[]): Promise<RouteStop[]> {
  const sortedStops = [...stops].sort((a, b) => a.stopOrder - b.stopOrder);
  const resolved: RouteStop[] = [];

  for (const stop of sortedStops) {
    if (stop.stationId) {
      resolved.push({
        stationId: stop.stationId,
        stopOrder: stop.stopOrder,
        arrivalTimeOffsetMins: stop.arrivalTimeOffsetMins,
        departureTimeOffsetMins: stop.departureTimeOffsetMins,
        distanceFromOrigin: stop.distanceFromOrigin,
      });
      continue;
    }

    const code = stop.stationCode?.trim().toUpperCase() ?? "";
    if (!code) {
      throw new TrainServiceError(
        400,
        "VALIDATION_ERROR",
        "Each route stop requires either stationId or stationCode."
      );
    }

    let station = await stationCollection.findOne({ code });
    if (!station) {
      const now = new Date();
      const stationName = stop.stationName?.trim() || code;
      const newStation: StationDoc = {
        name: stationName,
        code,
        city: stationName,
        distanceFromOrigin: stop.distanceFromOrigin,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      };
      const inserted = await stationCollection.insertOne(newStation);
      station = { ...newStation, _id: inserted.insertedId };
    }

    resolved.push({
      stationId: station._id as ObjectId,
      stopOrder: stop.stopOrder,
      arrivalTimeOffsetMins: stop.arrivalTimeOffsetMins,
      departureTimeOffsetMins: stop.departureTimeOffsetMins,
      distanceFromOrigin: stop.distanceFromOrigin,
    });
  }

  return resolved;
}

// সব ট্রেনের তালিকা নিয়ে আসার সার্ভিস
async function getAllTrains() {
  return trainCollection.find({}).sort({ createdAt: -1 }).toArray();
}

// আইডি দিয়ে নির্দিষ্ট একটি ট্রেনের তথ্য নিয়ে আসার সার্ভিস
async function getTrainById(trainId: string) {
  if (!ObjectId.isValid(trainId)) {
    throw new TrainServiceError(400, "INVALID_TRAIN_ID", "Invalid train ID.");
  }

  const train = await trainCollection.findOne({ _id: new ObjectId(trainId) });
  if (!train) {
    throw new TrainServiceError(404, "TRAIN_NOT_FOUND", "Train not found.");
  }

  return train;
}

// নতুন ট্রেন তৈরি ও ডাটাবেজে সেভ করার সার্ভিস (operator অথবা admin)
async function createTrain(payload: CreateTrainInput, actor: TrainActor) {
  const existing = await trainCollection.findOne({
    trainNumber: payload.trainNumber,
  });

  if (existing) {
    throw new TrainServiceError(
      409,
      "DUPLICATE_TRAIN_NUMBER",
      `Train number ${payload.trainNumber} already exists.`
    );
  }

  const resolvedStops = await resolveRouteStops(payload.routeStops);
  const now = new Date();
  const doc: ITrain = {
    trainNumber: payload.trainNumber,
    name: payload.name,
    routeStops: resolvedStops,
    coaches: payload.coaches,
    fareConfig: payload.fareConfig,
    createdBy: actor.userId,
    createdByRole: actor.role,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };

  const result = await trainCollection.insertOne(doc);
  return {
    ...doc,
    _id: result.insertedId,
  };
}

// নির্দিষ্ট ট্রেন আপডেট করার সার্ভিস (admin সব ট্রেন ও operator নিজের তৈরি ট্রেন আপডেট করতে পারবেন)
async function updateTrain(
  trainId: string,
  payload: UpdateTrainInput,
  actor: TrainActor
) {
  if (!ObjectId.isValid(trainId)) {
    throw new TrainServiceError(400, "INVALID_TRAIN_ID", "Invalid train ID.");
  }

  const _id = new ObjectId(trainId);
  const existing = await trainCollection.findOne({ _id });

  if (!existing) {
    throw new TrainServiceError(404, "TRAIN_NOT_FOUND", "Train not found.");
  }

  // অনুমোদন যাচাই: admin যেকোনো ট্রেন এবং operator কেবল নিজের যোগ করা ট্রেন আপডেট করতে পারবেন
  if (actor.role !== "admin" && existing.createdBy !== actor.userId) {
    throw new TrainServiceError(
      403,
      "FORBIDDEN",
      "Only an admin or the operator who created this train can update it."
    );
  }

  const updateFields: Partial<ITrain> = {
    updatedAt: new Date(),
  };

  if (payload.trainNumber !== undefined) {
    updateFields.trainNumber = payload.trainNumber;
  }
  if (payload.name !== undefined) {
    updateFields.name = payload.name;
  }
  if (payload.routeStops !== undefined) {
    updateFields.routeStops = await resolveRouteStops(payload.routeStops);
  }
  if (payload.coaches !== undefined) {
    updateFields.coaches = payload.coaches;
  }
  if (payload.fareConfig !== undefined) {
    updateFields.fareConfig = payload.fareConfig;
  }
  if (payload.isActive !== undefined) {
    updateFields.isActive = payload.isActive;
  }

  const updated = await trainCollection.findOneAndUpdate(
    { _id },
    {
      $set: updateFields,
    },
    { returnDocument: "after" }
  );

  return updated;
}

// নির্দিষ্ট ট্রেন ডিলিট করার সার্ভিস (admin সব ট্রেন ও operator নিজের তৈরি ট্রেন ডিলিট করতে পারবেন)
async function deleteTrain(trainId: string, actor: TrainActor) {
  if (!ObjectId.isValid(trainId)) {
    throw new TrainServiceError(400, "INVALID_TRAIN_ID", "Invalid train ID.");
  }

  const _id = new ObjectId(trainId);
  const existing = await trainCollection.findOne({ _id });

  if (!existing) {
    throw new TrainServiceError(404, "TRAIN_NOT_FOUND", "Train not found.");
  }

  // অনুমোদন যাচাই: admin যেকোনো ট্রেন এবং operator কেবল নিজের যোগ করা ট্রেন ডিলিট করতে পারবেন
  if (actor.role !== "admin" && existing.createdBy !== actor.userId) {
    throw new TrainServiceError(
      403,
      "FORBIDDEN",
      "Only an admin or the operator who created this train can delete it."
    );
  }

  await trainCollection.deleteOne({ _id });
  return { deletedId: trainId };
}

export default {
  getAllTrains,
  getTrainById,
  createTrain,
  updateTrain,
  deleteTrain,
};
