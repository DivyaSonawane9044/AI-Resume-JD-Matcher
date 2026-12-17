import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [react(), tailwindcss()],
    build: {
      rolldownOptions: {
        output: {
          // Long-lived vendor chunks: app deploys don't bust the cache for React itself.
          codeSplitting: {
            groups: [
              { name: "react", test: /node_modules[\\/](react|react-dom|scheduler|react-router)[\\/]/ },
              { name: "motion", test: /node_modules[\\/](framer-motion|motion-dom|motion-utils)[\\/]/ },
              { name: "query", test: /node_modules[\\/]@tanstack[\\/]/ },
            ],
          },
        },
      },
    },
    server: {
      port: 5173,
      // Same-origin /api in dev, mirroring the Vercel rewrite in production.
      proxy: {
        "/api": { target: env.API_PROXY_TARGET || "http://localhost:4000", changeOrigin: true },
      },
    },
  };
});
