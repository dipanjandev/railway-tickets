import http from "node:http";
import { app } from "./app";
import { connectDB, disconnectDB } from "./config/db";
import { env } from "./config/env";

async function startServer(): Promise<void> {
  await connectDB();
  console.log("Connected to MongoDB");

  const server: http.Server = app.listen(env.PORT, () => {
    console.log(`RailSheba server listening on http://localhost:${env.PORT}`);
  });

  const shutdown = async (signal: string): Promise<void> => {
    console.log(`Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => {
    void shutdown("SIGINT");
  });
  process.on("SIGTERM", () => {
    void shutdown("SIGTERM");
  });
}

startServer().catch((error: unknown) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});
