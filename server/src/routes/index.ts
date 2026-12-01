import { Router } from "express";
import { tarinRouter } from "../modules/train/train.route.ts";
import { AvailabilityRouter } from "../modules/availability/availablity.route.ts";

const router = Router();
router.use("/trains", tarinRouter);
router.use("/availability", AvailabilityRouter);

export default router;
