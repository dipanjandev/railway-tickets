import { Router } from "express";
import { adminRouter } from "../modules/admin/admin.route.ts";
import { AvailabilityRouter } from "../modules/availability/availablity.route.ts";
import { bookingRouter } from "../modules/booking/booking.route.ts";
import { paymentRouter } from "../modules/payment/payment.routes.ts";
import { tarinRouter } from "../modules/train/train.route.ts";
import { userRouter } from "../modules/user/user.route.ts";
import { chatRouter } from "../modules/chat/chat.routes.ts";

const router = Router();
router.use("/admin", adminRouter);
router.use("/trains", tarinRouter);
router.use("/bookings", bookingRouter);
router.use("/payments", paymentRouter);
router.use("/availability", AvailabilityRouter);
router.use("/users", userRouter);
router.use("/chats", chatRouter);

export default router;
