import { z } from "zod";

// অ্যাডমিন ওভারভিউ স্ট্যাটস কুয়েরির ঐচ্ছিক সময়সীমা (?days=7|30|365) যাচাইয়ের স্কিমা
export const adminOverviewQuerySchema = z
  .object({
    days: z.coerce
      .number()
      .int("days must be a whole number.")
      .min(1, "days must be at least 1.")
      .max(365, "days cannot exceed 365.")
      .optional(),
  })
  .strict();

export type AdminOverviewQueryInput = z.infer<typeof adminOverviewQuerySchema>;
