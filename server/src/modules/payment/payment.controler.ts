import type { Request, Response } from "express";
import { z } from "zod";
import paymentService, { PaymentValidationError } from "./payment.service.ts";

const getClientHost = () =>
  process.env.CLIENT_HOST_URL ?? "http://localhost:3000";

function readOptionalQueryParam(value: unknown): string | undefined {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  return undefined;
}

// GET /api/v1/payments-এর পেজিনেশন ও স্ট্যাটাস ফিল্টার যাচাইয়ের Zod স্কিমা
const listPaymentsQuerySchema = z.object({
  page: z.coerce
    .number()
    .int("page must be a whole number.")
    .min(1, "page must be at least 1.")
    .default(1),
  limit: z.coerce
    .number()
    .int("limit must be a whole number.")
    .min(1, "limit must be at least 1.")
    .max(100, "limit cannot exceed 100.")
    .default(10),
  status: z
    .enum(["INITIATED", "PAID", "FAILED", "CANCELLED", "REFUNDED"])
    .optional(),
});

// GET /api/v1/payments — admin/operator-এর জন্য সব পেমেন্ট ও user-এর জন্য কেবল নিজের পেমেন্ট তালিকা পেজিনেশনসহ রিটার্ন করে
const getAllPayments = async (req: Request, res: Response): Promise<void> => {
  const actor = res.locals.actor;
  if (!actor) {
    res.status(401).json({
      success: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Authentication required to access payment records.",
      },
    });
    return;
  }

  const parsedQuery = listPaymentsQuerySchema.safeParse({
    page: readOptionalQueryParam(req.query.page),
    limit: readOptionalQueryParam(req.query.limit),
    status: readOptionalQueryParam(req.query.status),
  });

  if (!parsedQuery.success) {
    res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid payment pagination or filter parameters.",
        details: parsedQuery.error.flatten().fieldErrors,
      },
    });
    return;
  }

  try {
    const filterUserId = actor.role === "user" ? actor.userId : undefined;
    const result = await paymentService.loadAllPayments({
      filterUserId,
      page: parsedQuery.data.page,
      limit: parsedQuery.data.limit,
      status: parsedQuery.data.status,
    });

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error: unknown) {
    console.error("Failed to fetch payment records:", error);
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to load payment records from database.",
      },
    });
  }
};

// ব্রাউজার /success রিডাইরেক্ট এবং ব্যাকগ্রাউন্ড /ipn নোটিফিকেশন—উভয় রিকোয়েস্ট নিরাপদে হ্যান্ডেল করা হচ্ছে
const completePayment = async (req: Request, res: Response) => {
  const clientHost = getClientHost();
  const isIpnRequest = req.path === "/ipn";

  try {
    const { val_id } = req.body as { val_id?: unknown };

    if (!val_id || typeof val_id !== "string") {
      if (isIpnRequest) {
        return res
          .status(400)
          .json({ success: false, message: "missing_val_id" });
      }
      return res.redirect(`${clientHost}/payment/fail?reason=missing_val_id`);
    }

    const result = await paymentService.verifyAndCompletePayment(val_id);

    // IPN কলব্যাক ব্যাকগ্রাউন্ডে আসে, তাই এখানে রিডাইরেক্ট না করে JSON রেসপন্স পাঠানো হচ্ছে
    if (isIpnRequest) {
      return res.status(200).json({ success: true, data: result });
    }

    const params = new URLSearchParams({
      tran_id: result.tranId,
      val_id: result.valId,
      amount: result.amount,
    });

    return res.redirect(`${clientHost}/payment/success?${params.toString()}`);
  } catch (error: unknown) {
    console.error("Payment completion error:", error);
    const reason =
      error instanceof PaymentValidationError
        ? error.reason
        : "validation_error";

    if (isIpnRequest) {
      return res.status(400).json({ success: false, message: reason });
    }

    return res.redirect(`${clientHost}/payment/fail?reason=${reason}`);
  }
};

// SSLCommerz থেকে পেমেন্ট ব্যর্থ (/fail) বা বাতিল (/cancel) কলব্যাক এলে ক্লায়েন্টে রিডাইরেক্ট করা হচ্ছে
const failPayment = async (req: Request, res: Response) => {
  const clientHost = getClientHost();
  const { tran_id, value_a } = req.body as {
    tran_id?: unknown;
    value_a?: unknown;
  };

  const tranId = typeof tran_id === "string" ? tran_id : undefined;
  const bookingId = typeof value_a === "string" ? value_a : undefined;

  await paymentService.handleFailedPayment(tranId, bookingId);

  const targetPath =
    req.path === "/cancel" ? "/payment/cancel" : "/payment/fail";

  return res.redirect(`${clientHost}${targetPath}`);
};

export default {
  getAllPayments,
  completePayment,
  failPayment,
};
