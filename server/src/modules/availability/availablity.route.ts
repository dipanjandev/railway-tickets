import express, { type Request, type Response } from "express";

export const AvailabilityRouter = express.Router();

AvailabilityRouter.get("/", (req: Request, res: Response) => {
  res.send({ message: "This is available message" });
});

AvailabilityRouter.get("/events", (req, res) => {
  res.send({ message: "This is router/events message" });
});

// mount the router on an app
