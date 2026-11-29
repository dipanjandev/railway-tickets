import mongoose, { ClientSession } from "mongoose";
import { env } from "./env";

/**
 * Establishes a MongoDB connection using Mongoose.
 * Requires MONGO_URI to be configured in the environment.
 */
export async function connectDB(): Promise<typeof mongoose> {
  if (!env.MONGO_URI) {
    throw new Error("MONGO_URI environment variable is required to connect to MongoDB.");
  }

  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  return mongoose.connect(env.MONGO_URI);
}

/**
 * Closes the active Mongoose connection cleanly during graceful shutdown.
 */
export async function disconnectDB(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

/**
 * Runs a callback inside an atomic MongoDB multi-document transaction.
 */
export async function withTransaction<T>(
  operation: (session: ClientSession) => Promise<T>
): Promise<T> {
  const session = await mongoose.startSession();
  try {
    let result: T | undefined;
    await session.withTransaction(async () => {
      result = await operation(session);
    });
    if (result === undefined) {
      throw new Error("Transaction completed without returning a result.");
    }
    return result;
  } finally {
    await session.endSession();
  }
}
