import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./src/__tests__/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    css: false,
    // findBy/waitFor may wait up to 5s (setup.ts) when the machine is busy, so a test needs more than the 5s default.
    testTimeout: 20_000,
  },
});
