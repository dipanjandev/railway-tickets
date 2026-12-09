import { Router } from "express";
import { requireRole } from "../../middleware/auth.middleware.ts";
import adminController from "./admin.controller.ts";

export const adminRouter = Router();

// সব অ্যাডমিন অ্যানালিটিক্স ও ম্যানেজমেন্ট রাউট কেবল প্রমাণিত admin রোলের জন্য সুরক্ষিত
adminRouter.use(requireRole(["admin"]));

// অ্যাডমিন ড্যাশবোর্ড ওভারভিউ পেজের সারসংক্ষেপ ও অ্যাগ্রিগেশন স্ট্যাটস
adminRouter.get("/overview-stats", adminController.getOverviewStats);
