import type { Request, Response } from "express";
import bookingService, { BookingServiceError } from "./booking.service.ts";
import {
  createBookingBodySchema,
  listBookingsQuerySchema,
} from "./booking.validator.ts";

// সার্ভিস এরর ও অপ্রত্যাশিত এররকে অভিন্ন JSON ফরম্যাটে পাঠানোর হেল্পার
function handleBookingError(res: Response, error: unknown, fallbackMessage: string): void {
  if (error instanceof BookingServiceError) {
    res.status(error.statusCode).json({
      success: false,
      error: {
        code: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
      },
    });
    return;
  }

  console.error(fallbackMessage, error);
  res.status(500).json({
    success: false,
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : fallbackMessage,
    },
  });
}

function readHeaderUserId(req: Request): string | undefined {
  const raw = req.headers["x-user-id"];
  if (typeof raw === "string") {
    return raw;
  }
  if (Array.isArray(raw)) {
    return raw[0];
  }
  return undefined;
}

// POST /api/v1/bookings (এবং /lock) — নতুন আনপেইড বুকিং সেভ করার কন্ট্রোলার
async function createBooking(req: Request, res: Response): Promise<void> {
  try {
    const actor = await bookingService.resolveBookingActor(
      req.headers.cookie,
      readHeaderUserId(req)
    );

    const parsed = createBookingBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid booking payload.",
          details: parsed.error.flatten(),
        },
      });
      return;
    }

    const booking = await bookingService.createUnpaidBooking(parsed.data, actor);
    res.status(201).json({
      success: true,
      data: booking,
    });
  } catch (error) {
    handleBookingError(res, error, "Failed to save booking information.");
  }
}

// GET /api/v1/bookings (ও /my-bookings, /my-tickets) — ইউজারের নিজের বুকিং তালিকা দেখার কন্ট্রোলার
async function getMyBookings(req: Request, res: Response): Promise<void> {
  try {
    const actor = await bookingService.resolveBookingActor(
      req.headers.cookie,
      readHeaderUserId(req)
    );

    const parsedQuery = listBookingsQuerySchema.safeParse({
      status:
        typeof req.query.status === "string" && req.query.status.trim() !== ""
          ? req.query.status.trim()
          : undefined,
      paymentStatus:
        typeof req.query.paymentStatus === "string" &&
        req.query.paymentStatus.trim() !== ""
          ? req.query.paymentStatus.trim()
          : undefined,
    });

    if (!parsedQuery.success) {
      res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid booking filter parameters.",
          details: parsedQuery.error.flatten(),
        },
      });
      return;
    }

    const bookings = await bookingService.getMyBookings(actor, parsedQuery.data);
    res.status(200).json({
      success: true,
      data: {
        bookings,
      },
    });
  } catch (error) {
    handleBookingError(res, error, "Failed to load bookings.");
  }
}

// GET /api/v1/bookings/:id — নির্দিষ্ট একটি বুকিং দেখার কন্ট্রোলার
async function getBookingById(req: Request, res: Response): Promise<void> {
  try {
    const actor = await bookingService.resolveBookingActor(
      req.headers.cookie,
      readHeaderUserId(req)
    );

    const rawId = req.params.id;
    const bookingId = Array.isArray(rawId) ? (rawId[0] ?? "") : (rawId ?? "");
    const booking = await bookingService.getBookingById(bookingId, actor);

    res.status(200).json({
      success: true,
      data: booking,
    });
  } catch (error) {
    handleBookingError(res, error, "Failed to fetch booking details.");
  }
}

export default {
  createBooking,
  getMyBookings,
  getBookingById,
};
