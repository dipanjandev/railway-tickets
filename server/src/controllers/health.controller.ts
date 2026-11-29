import { Request, Response } from "express";
import mongoose from "mongoose";

interface HealthResponseData {
  status: "ok";
  service: string;
  dbConnected: boolean;
  timestamp: string;
}

/**
 * Returns server liveness and MongoDB connection status.
 */
export function getHealthStatus(_req: Request, res: Response): void {
  const data: HealthResponseData = {
    status: "ok",
    service: "railsheba-server",
    dbConnected: mongoose.connection.readyState === 1,
    timestamp: new Date().toISOString(),
  };

  res.status(200).json({
    success: true,
    data,
  });
}
