import { AlertTriangle, CircleX, Info, Terminal } from "lucide-react";
import { cn } from "../../../lib/cn";
import type { ConsoleLine } from "../../../lib/career/sandbox";

export type ConsoleEntry = ConsoleLine | { level: "uncaught"; text: string; line: number | null } | { level: "system"; text: string };

const STYLES: Record<ConsoleEntry["level"], string> = {
  log: "text-fg",
  info: "text-fg",
  warn: "bg-warning-soft text-warning",
  error: "bg-danger-soft text-danger",
  uncaught: "bg-danger-soft text-danger",
  system: "text-fg-muted italic",
};

function Icon({ level }: { level: ConsoleEntry["level"] }) {
  const cls = "mt-0.5 h-3.5 w-3.5 shrink-0";
  if (level === "warn") return <AlertTriangle className={cls} aria-label="Warning" />;
  if (level === "error" || level === "uncaught") return <CircleX className={cls} aria-label="Error" />;
  if (level === "info") return <Info className={cls} aria-label="Info" />;
  return <span className="w-3.5 shrink-0" aria-hidden />;
}

/** Captured console output. Scrolls inside itself; long lines wrap instead of widening the page. */
export function ConsoleOutput({ entries, empty = "Run your code to see console output here.", className, label = "Console output" }: { entries: ConsoleEntry[]; empty?: string; className?: string; label?: string }) {
  return (
    <section aria-label={label} className={cn("min-w-0 overflow-hidden rounded-lg border border-border bg-surface", className)}>
      <h3 className="flex items-center gap-2 border-b border-border px-3 py-2 text-xs font-semibold uppercase tracking-wide text-fg-muted">
        <Terminal className="h-3.5 w-3.5" aria-hidden />
        {label}
      </h3>
      <div className="max-h-72 overflow-auto font-mono text-xs leading-5 sm:text-sm" tabIndex={0} role="log" aria-label={`${label} lines`}>
        {entries.length ? (
          <ol>
            {entries.map((e, i) => (
              <li key={i} className={cn("flex gap-2 border-b border-border px-3 py-1 last:border-0", STYLES[e.level])}>
                <Icon level={e.level} />
                <span className="min-w-0 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                  {e.level === "uncaught" ? `${e.text}${e.line ? ` (line ${e.line})` : ""}` : e.text}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="px-3 py-4 font-sans text-sm text-fg-muted">{empty}</p>
        )}
      </div>
    </section>
  );
}
