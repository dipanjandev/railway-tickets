import { Router } from "express";
import trainControler from "./train.controler.ts";

export const tarinRouter = Router();

tarinRouter.get("/", trainControler.getAllTrains);
