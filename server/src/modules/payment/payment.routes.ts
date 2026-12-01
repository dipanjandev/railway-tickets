import { Router } from "express";
import paymentControler from "./payment.controler.ts";

export const paymentRouter = Router();

paymentRouter.get("/", paymentControler.getAllPayments);
