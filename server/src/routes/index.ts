import { Router } from "express";
import { tarinRouter } from "../modules/train/train.route.ts";
import { AvailabilityRouter } from "../modules/availability/availablity.route.ts";
import { paymentRouter } from "../modules/payment/payment.routes.ts";

const router = Router();
router.use("/trains", tarinRouter);
router.use("/payments", paymentRouter);
router.use("/availability", AvailabilityRouter);

export default router;
