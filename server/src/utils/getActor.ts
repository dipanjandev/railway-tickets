import type { Response } from "express";
import type { AuthenticatedActor } from "../middleware/auth.middleware.ts";

export const getAuthenticatedActor = (res: Response): AuthenticatedActor => {
  const actor = res.locals.actor;
  if (!actor) {
    // আপনার যদি গ্লোবাল এরর হ্যান্ডলার থাকে তবে কাস্টম এরর থ্রো করতে পারেন
    throw new Error("UNAUTHORIZED");
  }
  return actor;
};
