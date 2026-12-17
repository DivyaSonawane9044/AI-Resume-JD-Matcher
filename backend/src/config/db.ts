import mongoose from "mongoose";
import { env } from "./env.js";
import { logger } from "../utils/logger.js";

type MemoryServer = { getUri(): string; stop(): Promise<boolean> };
let memoryServer: MemoryServer | null = null;

/**
 * Connects to MongoDB. Without MONGO_URI (local dev/tests) it starts an
 * in-memory MongoDB so the app runs with zero setup. Data resets on restart.
 */
export async function connectDB(): Promise<{ inMemory: boolean }> {
  let uri = env.MONGO_URI;
  const inMemory = !uri;

  if (inMemory) {
    // Dynamic import: mongodb-memory-server is a dev dependency only.
    const { MongoMemoryServer } = await import("mongodb-memory-server");
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri();
  }

  mongoose.set("strictQuery", true);
  await mongoose.connect(uri);
  logger.info(`MongoDB connected (${inMemory ? "in-memory" : "external"})`);
  return { inMemory };
}

export async function disconnectDB(): Promise<void> {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

export function dbStatus(): "connected" | "connecting" | "disconnected" {
  switch (mongoose.connection.readyState) {
    case 1:
      return "connected";
    case 2:
      return "connecting";
    default:
      return "disconnected";
  }
}
