import { Router } from "express";
import { requireRole } from "../../middleware/auth.middleware.ts";
import trainControler from "./train.controler.ts";

export const tarinRouter = Router();

// পাবলিক ট্রেন সার্চ ও ডিটেইলস সবার জন্য উন্মুক্ত; কিন্তু তৈরি/আপডেট/ডিলিট শুধু প্রমাণিত operator বা admin-এর জন্য
tarinRouter.get("/", trainControler.getAllTrains);
tarinRouter.get("/:id", trainControler.getTrainById);
tarinRouter.post("/", requireRole(["operator", "admin"]), trainControler.createTrain);
tarinRouter.patch("/:id", requireRole(["operator", "admin"]), trainControler.updateTrain);
tarinRouter.delete("/:id", requireRole(["operator", "admin"]), trainControler.deleteTrain);
