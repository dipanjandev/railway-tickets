import type { Request, Response } from "express";
import paymentService, { PaymentValidationError } from "./payment.service.ts";

const getClientHost = () =>
  process.env.CLIENT_HOST_URL ?? "http://localhost:3000";

// GET /api/v1/payments — admin/operator-এর জন্য সব পেমেন্ট ও user-এর জন্য কেবল নিজের পেমেন্ট তালিকা রিটার্ন করে
const getAllPayments = async (_req: Request, res: Response): Promise<void> => {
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

  try {
    const filterUserId = actor.role === "user" ? actor.userId : undefined;
    const payments = await paymentService.loadAllPayments(filterUserId);

    res.status(200).json({
      success: true,
      data: payments,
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
