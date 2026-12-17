import { UserModel } from "../models/User.js";
import { hashPassword } from "./auth.service.js";
import { logger } from "../utils/logger.js";

export const DEMO_EMAIL = "demo@resumematch.dev";
export const DEMO_PASSWORD = "DemoPass123";

/** Idempotent: creates the demo user if missing. Sample analyses are added by the analysis seed. */
export async function seedDemoUser() {
  const existing = await UserModel.findOne({ email: DEMO_EMAIL });
  if (existing) return existing;
  const user = await UserModel.create({
    name: "Demo User",
    email: DEMO_EMAIL,
    passwordHash: await hashPassword(DEMO_PASSWORD),
    isDemo: true,
  });
  logger.info(`Seeded demo account: ${DEMO_EMAIL}`);
  return user;
}
