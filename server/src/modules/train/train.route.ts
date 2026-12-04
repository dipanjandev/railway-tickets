import { Router } from "express";
import trainControler from "./train.controler.ts";

export const tarinRouter = Router();

// TODO: পরবর্তীতে Better Auth requireAuth ও requireRole(["operator", "admin"]) মিডলওয়্যার যুক্ত করুন
tarinRouter.get("/", trainControler.getAllTrains);
tarinRouter.get("/:id", trainControler.getTrainById);
tarinRouter.post("/", trainControler.createTrain);
tarinRouter.patch("/:id", trainControler.updateTrain);
tarinRouter.delete("/:id", trainControler.deleteTrain);
