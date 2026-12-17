import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    env: { NODE_ENV: "test", JWT_SECRET: "test-secret-that-is-at-least-32-characters", MONGO_URI: "", GEMINI_API_KEY: "", GEMINI_API_KEY_FALLBACK: "" },
    // The in-memory MongoDB binary can take a while to download on first run.
    hookTimeout: 120_000,
    testTimeout: 30_000, // first PDF parse loads pdf.js, which is slow on a cold start
  },
});
