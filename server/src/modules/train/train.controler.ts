import type { Request, Response } from "express";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { userCollection } from "../user/user.model.ts";
import trainService, {
  TrainServiceError,
  type TrainActor,
} from "./train.service.ts";

// রুট স্টপ ভ্যালিডেশন স্কিমা (stationId অথবা stationCode যেকোনো একটি গ্রহণযোগ্য)
const routeStopSchema = z
  .object({
    stationId: z
      .string()
      .trim()
      .refine((val) => ObjectId.isValid(val), "Invalid stationId")
      .transform((val) => new ObjectId(val))
      .optional(),
    stationCode: z.string().trim().min(1).max(12).optional(),
    stationName: z.string().trim().min(1).optional(),
    stopOrder: z.number().int().min(1),
    arrivalTimeOffsetMins: z.number().int().nullable(),
    departureTimeOffsetMins: z.number().int().nullable(),
    distanceFromOrigin: z.number().min(0),
  })
  .refine(
    (stop) => Boolean(stop.stationId || stop.stationCode),
    "Each route stop must provide either stationId or stationCode."
  );

// সিট কনফিগ ভ্যালিডেশন স্কিমা
const seatConfigSchema = z.object({
  seatNumber: z.string().min(1),
  row: z.number().int().min(1),
  col: z.number().int().min(1),
  seatType: z.enum(["WINDOW", "AISLE", "BERTH"]),
});

// কোচ কনফিগ ভ্যালিডেশন স্কিমা
const coachConfigSchema = z.object({
  coachName: z.string().min(1),
  classType: z.enum(["SHOVON_CHAIR", "SNIGDHA", "AC_B"]),
  totalSeats: z.number().int().min(1),
  seats: z.array(seatConfigSchema).default([]),
});

// ভাড়া কনফিগ ভ্যালিডেশন স্কিমা
const fareRuleSchema = z.object({
  ratePerKm: z.number().min(0),
  minimumFare: z.number().min(0),
});

// নতুন ট্রেন তৈরির Zod স্কিমা
const createTrainSchema = z.object({
  trainNumber: z.string().trim().min(1),
  name: z.string().trim().min(1),
  routeStops: z.array(routeStopSchema).min(2),
  coaches: z.array(coachConfigSchema).min(1),
  fareConfig: z.object({
    SHOVON_CHAIR: fareRuleSchema,
    SNIGDHA: fareRuleSchema,
    AC_B: fareRuleSchema,
  }),
});

// ট্রেন আপডেটের Zod স্কিমা
const updateTrainSchema = createTrainSchema.partial().extend({
  isActive: z.boolean().optional(),
});

// পাবলিক ট্রেন সার্চ কুয়েরি প্যারামিটার ভ্যালিডেশন স্কিমা
const optionalQueryString = z.preprocess(
  (val) => (typeof val === "string" && val.trim() === "" ? undefined : val),
  z.string().trim().max(100).optional()
);

const trainSearchQuerySchema = z.object({
  from: optionalQueryString,
  to: optionalQueryString,
  date: z.preprocess(
    (val) => (typeof val === "string" && val.trim() === "" ? undefined : val),
    z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (expected YYYY-MM-DD).")
      .optional()
  ),
  class: z.preprocess(
    (val) => (typeof val === "string" && val.trim() === "" ? undefined : val),
    z.enum(["ALL", "SHOVON_CHAIR", "SNIGDHA", "AC_B"]).optional()
  ),
});

// রিকোয়েস্ট থেকে ইউজার আইডি নিয়ে ডাটাবেজ থেকে রোল যাচাই করার হেল্পার (শুধু operator ও admin অনুমোদিত)
// TODO: পরবর্তীতে Better Auth সেশন মিডলওয়্যার যুক্ত হলে সেশন কুকি থেকে ইউজার যাচাই করা হবে
async function resolveTrainActor(req: Request, res: Response): Promise<TrainActor | null> {
  const rawHeader = req.headers["x-user-id"] ?? req.headers["x-operator-id"];
  const userId = typeof rawHeader === "string" ? rawHeader.trim() : "";

  if (!userId || !ObjectId.isValid(userId)) {
    res.status(401).json({
      success: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Valid user ID header (x-user-id or x-operator-id) is required.",
      },
    });
    return null;
  }

  const user = await userCollection.findOne({ _id: new ObjectId(userId) });
  if (!user) {
    res.status(401).json({
      success: false,
      error: {
        code: "UNAUTHORIZED",
        message: "User account not found.",
      },
    });
    return null;
  }

  // শুধুমাত্র operator অথবা admin ট্রেনে CRUD অপারেশন চালাতে পারবেন
  if (user.role !== "operator" && user.role !== "admin") {
    res.status(403).json({
      success: false,
      error: {
        code: "FORBIDDEN",
        message: "Only operator and admin roles are allowed to manage trains.",
      },
    });
    return null;
  }

  return {
    userId,
    role: user.role,
  };
}

// সব ট্রেন অথবা সার্চ ফিল্টার অনুযায়ী ট্রেন দেখার কন্ট্রোলার (GET /api/v1/trains)
async function getAllTrains(req: Request, res: Response) {
  const parsed = trainSearchQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid train search query parameters.",
        details: parsed.error.flatten(),
      },
    });
    return;
  }

  try {
    const trains = await trainService.getAllTrains({
      from: parsed.data.from,
      to: parsed.data.to,
      date: parsed.data.date,
      seatClass: parsed.data.class,
    });
    res.status(200).json({ success: true, data: trains });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: error instanceof Error ? error.message : "Failed to fetch trains.",
      },
    });
  }
}

// নির্দিষ্ট একটি ট্রেন দেখার কন্ট্রোলার (GET /api/v1/trains/:id)
async function getTrainById(req: Request, res: Response) {
  const trainId = String(req.params.id ?? "");
  try {
    const train = await trainService.getTrainById(trainId);
    res.status(200).json({ success: true, data: train });
  } catch (error) {
    if (error instanceof TrainServiceError) {
      res.status(error.statusCode).json({
        success: false,
        error: { code: error.code, message: error.message },
      });
      return;
    }
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: error instanceof Error ? error.message : "Failed to fetch train.",
      },
    });
  }
}

// নতুন ট্রেন যোগ করার কন্ট্রোলার (POST /api/v1/trains)
async function createTrain(req: Request, res: Response) {
  const actor = await resolveTrainActor(req, res);
  if (!actor) return;

  const parsed = createTrainSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid train payload.",
        details: parsed.error.flatten(),
      },
    });
    return;
  }

  try {
    const created = await trainService.createTrain(parsed.data, actor);
    res.status(201).json({ success: true, data: created });
  } catch (error) {
    if (error instanceof TrainServiceError) {
      res.status(error.statusCode).json({
        success: false,
        error: { code: error.code, message: error.message },
      });
      return;
    }
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: error instanceof Error ? error.message : "Failed to create train.",
      },
    });
  }
}

// ট্রেন আপডেট করার কন্ট্রোলার (PATCH /api/v1/trains/:id)
async function updateTrain(req: Request, res: Response) {
  const actor = await resolveTrainActor(req, res);
  if (!actor) return;

  const parsed = updateTrainSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid update payload.",
        details: parsed.error.flatten(),
      },
    });
    return;
  }

  const trainId = String(req.params.id ?? "");
  try {
    const updated = await trainService.updateTrain(trainId, parsed.data, actor);
    res.status(200).json({ success: true, data: updated });
  } catch (error) {
    if (error instanceof TrainServiceError) {
      res.status(error.statusCode).json({
        success: false,
        error: { code: error.code, message: error.message },
      });
      return;
    }
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: error instanceof Error ? error.message : "Failed to update train.",
      },
    });
  }
}

// ট্রেন ডিলিট করার কন্ট্রোলার (DELETE /api/v1/trains/:id)
async function deleteTrain(req: Request, res: Response) {
  const actor = await resolveTrainActor(req, res);
  if (!actor) return;

  const trainId = String(req.params.id ?? "");
  try {
    const result = await trainService.deleteTrain(trainId, actor);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    if (error instanceof TrainServiceError) {
      res.status(error.statusCode).json({
        success: false,
        error: { code: error.code, message: error.message },
      });
      return;
    }
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: error instanceof Error ? error.message : "Failed to delete train.",
      },
    });
  }
}

export default {
  getAllTrains,
  getTrainById,
  createTrain,
  updateTrain,
  deleteTrain,
};
