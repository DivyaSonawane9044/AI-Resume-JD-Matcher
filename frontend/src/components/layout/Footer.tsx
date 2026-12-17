import { useHealth } from "../../hooks/useHealth";
import { cn } from "../../lib/cn";

function ApiStatus() {
  const { data, isLoading, isError } = useHealth();
  const ok = data?.status === "ok";
  const label = isLoading ? "Checking API…" : isError || !ok ? "API offline" : `API online · AI ${data.aiMode === "live" ? "live" : "demo mode"}`;

  return (
    <span className="inline-flex items-center gap-2" role="status">
      <span
        aria-hidden
        className={cn("h-2 w-2 rounded-full", isLoading ? "bg-fg-subtle" : ok && !isError ? "bg-success" : "bg-danger")}
      />
      {label}
    </span>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-sm text-fg-muted sm:flex-row sm:px-6">
        <p>Built by Divya · React, Express, MongoDB &amp; Gemini</p>
        <ApiStatus />
      </div>
    </footer>
  );
}
