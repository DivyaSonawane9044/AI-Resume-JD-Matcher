import { RouterProvider } from "react-router";
import { QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import { queryClient } from "./lib/queryClient";
import { ThemeProvider } from "./components/layout/ThemeProvider";
import { router } from "./routes/router";
import { ToastProvider } from "./components/ui/ToastProvider";

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        {/* "user" = honour prefers-reduced-motion for every Framer Motion animation. */}
        <MotionConfig reducedMotion="user">
          <ToastProvider>
            <RouterProvider router={router} />
          </ToastProvider>
        </MotionConfig>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
