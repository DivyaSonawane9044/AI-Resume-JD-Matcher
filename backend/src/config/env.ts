import dotenv from "dotenv";
import { z } from "zod";

// Tests must be hermetic: never read the developer's .env (and never spend real API quota).
if (process.env.NODE_ENV !== "test") dotenv.config({ quiet: true });

/**
 * All environment variables are read and validated here, once, at startup.
 * The rest of the app imports `env` and never touches `process.env` directly.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGO_URI: z.string().trim().optional().default(""),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  CLIENT_URL: z.string().default("http://localhost:5173"),
  // Number of proxies in front of the API. Render alone = 1; Vercel rewrite → Render = 2.
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(1),
  GEMINI_API_KEY: z.string().trim().optional().default(""),
  GEMINI_API_KEY_FALLBACK: z.string().trim().optional().default(""),
  GEMINI_MODEL: z.string().trim().default("gemini-3.6-flash"),
  GEMINI_FALLBACK_MODEL: z.string().trim().default("gemini-3.5-flash-lite"),
  GEMINI_CHAT_MODEL: z.string().trim().default("gemini-3.5-flash-lite"),
  // Job discovery (services/jobs). All optional: the keyless sources work without any of these.
  ADZUNA_APP_ID: z.string().trim().optional().default(""),
  ADZUNA_APP_KEY: z.string().trim().optional().default(""),
  ADZUNA_COUNTRY: z.string().trim().toLowerCase().regex(/^[a-z]{2}$/, "ADZUNA_COUNTRY must be a 2-letter country code").default("in"),
  // Google for Jobs through authorised APIs (never scraped). Each is skipped while its key is empty.
  // JSearch free plan ≈ 200 requests/month: 3 queries × 2 runs/day ≈ 186. SerpApi free ≈ 100 searches/month: 2 × 1/day ≈ 62.
  JSEARCH_API_KEY: z.string().trim().optional().default(""),
  JSEARCH_QUERIES: z.string().trim().default("software developer in India,full stack developer in India,react developer remote"),
  JSEARCH_COUNTRY: z.string().trim().toLowerCase().regex(/^[a-z]{2}$/, "JSEARCH_COUNTRY must be a 2-letter country code").default("in"),
  SERPAPI_KEY: z.string().trim().optional().default(""),
  SERPAPI_QUERIES: z.string().trim().default("software developer,full stack developer"),
  SERPAPI_LOCATION: z.string().trim().default("India"),
  JOB_SOURCE_BOARDS: z.string().trim().optional().default(""),
  JOBS_STALE_DAYS: z.coerce.number().int().min(1).max(60).default(3),
  JOBS_SCHEDULER: z.enum(["on", "off"]).default("on"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("❌ Invalid environment variables:");
  for (const issue of parsed.error.issues) {
    console.error(`   ${issue.path.join(".")}: ${issue.message}`);
  }
  process.exit(1);
}

if (parsed.data.NODE_ENV === "production" && !parsed.data.MONGO_URI) {
  console.error("❌ MONGO_URI is required in production.");
  process.exit(1);
}

export const env = {
  ...parsed.data,
  isProd: parsed.data.NODE_ENV === "production",
  isTest: parsed.data.NODE_ENV === "test",
  clientOrigins: parsed.data.CLIENT_URL.split(",").map((s) => s.trim()).filter(Boolean),
  aiMode: parsed.data.GEMINI_API_KEY ? ("live" as const) : ("mock" as const),
};
