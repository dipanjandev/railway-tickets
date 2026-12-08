import type { Request, Response } from "express";
import bookingService, { BookingServiceError } from "./booking.service.ts";
import {
  createBookingBodySchema,
  listBookingsQuerySchema,
  listTrainBookingsQuerySchema,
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

function readQueryString(value: unknown): string | undefined {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed !== "" ? trimmed : undefined;
  }
  return undefined;
}

function readRouteParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? "";
  }
  return value ?? "";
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
      status: readQueryString(req.query.status),
      paymentStatus: readQueryString(req.query.paymentStatus),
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

// GET /api/v1/bookings/train/:trainId — নির্দিষ্ট একটি ট্রেনের সব বুকিং দেখার কন্ট্রোলার (অপারেটর ও অ্যাডমিন)
async function getBookingsByTrainId(req: Request, res: Response): Promise<void> {
  try {
    const actor = await bookingService.resolveBookingActor(
      req.headers.cookie,
      readHeaderUserId(req)
    );

    const parsedQuery = listTrainBookingsQuerySchema.safeParse({
      journeyDate: readQueryString(req.query.journeyDate),
      status: readQueryString(req.query.status),
      paymentStatus: readQueryString(req.query.paymentStatus),
    });

    if (!parsedQuery.success) {
      res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid train booking filter parameters.",
          details: parsedQuery.error.flatten(),
        },
      });
      return;
    }

    const trainId = readRouteParam(req.params.trainId);
    const result = await bookingService.getBookingsByTrainId(
      trainId,
      actor,
      parsedQuery.data
    );

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    handleBookingError(res, error, "Failed to load train bookings.");
  }
}

// GET /api/v1/bookings/:id — নির্দিষ্ট একটি বুকিং দেখার কন্ট্রোলার
async function getBookingById(req: Request, res: Response): Promise<void> {
  try {
    const actor = await bookingService.resolveBookingActor(
      req.headers.cookie,
      readHeaderUserId(req)
    );

    const bookingId = readRouteParam(req.params.id);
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
  getBookingsByTrainId,
  getBookingById,
};
