import { Router } from "express";
import userControler from "./user.controler.ts";

export const userRouter = Router();

// TODO: পরবর্তীতে রাউট প্রটেকশন চালু করলে এখানে requireAuth ও requireRole("admin") মিডলওয়্যার যুক্ত করা হবে
userRouter.get("/", userControler.getAllUsers);
userRouter.patch("/:id/role", userControler.updateUserRole);
