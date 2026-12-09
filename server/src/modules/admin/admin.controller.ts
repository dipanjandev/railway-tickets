import type { Request, Response } from "express";
import { getAdminOverviewStats } from "./admin.service.ts";
import { adminOverviewQuerySchema } from "./admin.validator.ts";

// ফাঁকা স্ট্রিং এড়িয়ে নিরাপদে সিঙ্গেল কুয়েরি প্যারামিটার পড়ার হেল্পার
function readOptionalQueryValue(value: unknown): string | undefined {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed !== "" ? trimmed : undefined;
  }
  return undefined;
}

// GET /api/v1/admin/overview-stats — অ্যাডমিন ড্যাশবোর্ড ওভারভিউ সারসংক্ষেপ পাঠানোর কন্ট্রোলার
async function getOverviewStats(req: Request, res: Response): Promise<void> {
  try {
    const parsedQuery = adminOverviewQuerySchema.safeParse({
      days: readOptionalQueryValue(req.query.days),
    });

    if (!parsedQuery.success) {
      res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid admin overview filter parameters.",
          details: parsedQuery.error.flatten(),
        },
      });
      return;
    }

    const stats = await getAdminOverviewStats(parsedQuery.data);
    res.status(200).json({
      success: true,
      data: stats,
    });
  } catch (error: unknown) {
    console.error("Failed to load admin overview stats:", error);
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message:
          error instanceof Error
            ? error.message
            : "Failed to load admin overview statistics.",
      },
    });
  }
}

export default {
  getOverviewStats,
};
