import type { ReactElement, ReactNode } from "react";
import { render } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import { ThemeProvider } from "../components/layout/ThemeProvider";

/** Renders with the same providers as the app, using a fresh query cache per test. */
export function renderWithProviders(ui: ReactElement, { route = "/" } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <ThemeProvider>
        <MemoryRouter initialEntries={[route]}>{children}</MemoryRouter>
      </ThemeProvider>
    </QueryClientProvider>
  );
  return { client, ...render(ui, { wrapper: Wrapper }) };
}

/** Stubs fetch so /api/auth/me answers "logged out". */
export function mockLoggedOut() {
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ error: { code: "UNAUTHORIZED", message: "x" } }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    })) as typeof fetch;
}
