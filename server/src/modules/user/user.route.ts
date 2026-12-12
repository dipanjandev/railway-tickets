import { Router } from "express";
import { requireRole } from "../../middleware/auth.middleware.ts";
import userControler from "./user.controler.ts";

export const userRouter = Router();

// সব ইউজার ম্যানেজমেন্ট ও রোল পরিবর্তনের রাউট শুধুমাত্র প্রমাণিত admin রোলের জন্য সুরক্ষিত
userRouter.use(requireRole(["admin"]));

userRouter.get("/", userControler.getAllUsers);
userRouter.patch("/:id/role", userControler.updateUserRole);
