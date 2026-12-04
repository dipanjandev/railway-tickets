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

export type TrainClassFilter = "ALL" | "SHOVON_CHAIR" | "SNIGDHA" | "AC_B";

export interface TrainSearchFilters {
  from?: string | undefined;
  to?: string | undefined;
  date?: string | undefined;
  seatClass?: TrainClassFilter | undefined;
}

// ইউজারের ফ্রি-টেক্সট ইনপুট থেকে নিরাপদ regex তৈরির হেল্পার
function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// স্টেশনের নাম, শহর অথবা কোড অনুযায়ী stations কালেকশন থেকে মিল থাকা স্টেশন আইডি খুঁজে বের করা
async function findMatchingStationIds(searchTerm: string): Promise<ObjectId[]> {
  const escaped = escapeRegex(searchTerm.trim());
  if (!escaped) {
    return [];
  }

  const exactCodeRegex = new RegExp(`^${escaped}$`, "i");
  const partialNameRegex = new RegExp(escaped, "i");

  const matchedStations = await stationCollection
    .find(
      {
        isActive: { $ne: false },
        $or: [
          { code: exactCodeRegex },
          { name: partialNameRegex },
          { city: partialNameRegex },
        ],
      },
      { projection: { _id: 1 } }
    )
    .toArray();

  return matchedStations
    .map((station) => station._id)
    .filter((id): id is ObjectId => id instanceof ObjectId);
}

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

// সব ট্রেন অথবা সার্চ ফিল্টার (from, to, date, class) অনুযায়ী ট্রেনের তালিকা নিয়ে আসার সার্ভিস
async function getAllTrains(filters?: TrainSearchFilters) {
  const from = filters?.from?.trim();
  const to = filters?.to?.trim();
  const date = filters?.date?.trim();
  const seatClass = filters?.seatClass;

  const hasSearchFilter = Boolean(
    from || to || date || (seatClass && seatClass !== "ALL")
  );

  // কোনো সার্চ ফিল্টার না থাকলে (যেমন ড্যাশবোর্ড তালিকা) সব ট্রেন রিটার্ন করা হবে
  if (!hasSearchFilter) {
    return trainCollection.find({}).sort({ createdAt: -1 }).toArray();
  }

  // সার্চ মোডে কেবল সক্রিয় ট্রেন এবং নির্বাচিত আসন শ্রেণি (যদি ALL না হয়) ফিল্টার করা হচ্ছে
  // নোট: এখনো Schedules কালেকশন তৈরি হয়নি, তাই date প্যারামটি ভ্যালিডেট করে রাখা হয়েছে
  const query: Record<string, unknown> = { isActive: true };
  if (seatClass && seatClass !== "ALL") {
    query["coaches.classType"] = seatClass;
  }

  let fromStationIdSet: Set<string> | null = null;
  let toStationIdSet: Set<string> | null = null;

  if (from) {
    const fromIds = await findMatchingStationIds(from);
    if (fromIds.length === 0) {
      return [];
    }
    fromStationIdSet = new Set(fromIds.map((id) => String(id)));
    query["routeStops.stationId"] = { $in: fromIds };
  }

  if (to) {
    const toIds = await findMatchingStationIds(to);
    if (toIds.length === 0) {
      return [];
    }
    toStationIdSet = new Set(toIds.map((id) => String(id)));
  }

  const candidates = await trainCollection
    .find(query)
    .sort({ createdAt: -1 })
    .toArray();

  if (!fromStationIdSet && !toStationIdSet) {
    return candidates;
  }

  // সেগমেন্ট দিকনির্দেশনা (fromStop.stopOrder < toStop.stopOrder) যাচাই করা হচ্ছে
  return candidates.filter((train) => {
    const matchingFromStops = fromStationIdSet
      ? train.routeStops.filter((stop) =>
          fromStationIdSet.has(String(stop.stationId))
        )
      : train.routeStops;

    const matchingToStops = toStationIdSet
      ? train.routeStops.filter((stop) =>
          toStationIdSet.has(String(stop.stationId))
        )
      : train.routeStops;

    if (fromStationIdSet && toStationIdSet) {
      return matchingFromStops.some((fromStop) =>
        matchingToStops.some((toStop) => fromStop.stopOrder < toStop.stopOrder)
      );
    }

    if (fromStationIdSet) {
      return matchingFromStops.length > 0;
    }

    return matchingToStops.length > 0;
  });
}

// আইডি দিয়ে নির্দিষ্ট একটি ট্রেনের তথ্য ও রুট স্টেশনগুলোর বিবরণ নিয়ে আসার সার্ভিস
async function getTrainById(trainId: string) {
  if (!ObjectId.isValid(trainId)) {
    throw new TrainServiceError(400, "INVALID_TRAIN_ID", "Invalid train ID.");
  }

  const train = await trainCollection.findOne({ _id: new ObjectId(trainId) });
  if (!train) {
    throw new TrainServiceError(404, "TRAIN_NOT_FOUND", "Train not found.");
  }

  const sortedStops = [...train.routeStops].sort(
    (a, b) => a.stopOrder - b.stopOrder
  );

  const stationIds = sortedStops.map((stop) => stop.stationId);
  const stations =
    stationIds.length > 0
      ? await stationCollection
          .find(
            { _id: { $in: stationIds } },
            { projection: { name: 1, code: 1, city: 1 } }
          )
          .toArray()
      : [];

  const stationMap = new Map(
    stations.map((station) => [
      String(station._id),
      {
        _id: station._id,
        name: station.name,
        code: station.code,
        city: station.city,
      },
    ])
  );

  const populatedRouteStops = sortedStops.map((stop) => ({
    ...stop,
    station: stationMap.get(String(stop.stationId)) ?? null,
  }));

  return {
    ...train,
    routeStops: populatedRouteStops,
  };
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
