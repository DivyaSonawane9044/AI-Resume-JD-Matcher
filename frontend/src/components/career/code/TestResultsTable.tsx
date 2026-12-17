import { CheckCircle2, Clock, MinusCircle, XCircle } from "lucide-react";
import { cn } from "../../../lib/cn";
import { formatArgs, formatValue } from "../../../lib/career/codeCompare";
import type { TestOutcome, TestStatus } from "../../../lib/career/sandbox";

const STATUS: Record<TestStatus, { label: string; cls: string; Icon: typeof CheckCircle2 }> = {
  passed: { label: "Passed", cls: "text-success", Icon: CheckCircle2 },
  failed: { label: "Wrong answer", cls: "text-danger", Icon: XCircle },
  error: { label: "Error", cls: "text-danger", Icon: XCircle },
  timeout: { label: "Timed out", cls: "text-warning", Icon: Clock },
  "not-run": { label: "Not run", cls: "text-fg-muted", Icon: MinusCircle },
};

/**
 * Per-test results. Hidden tests (index ≥ visibleCount) show their input only after Submit, which
 * is fine: Submit fetched them anyway. Scrolls horizontally inside itself on narrow screens.
 */
export function TestResultsTable({ outcomes, caption }: { outcomes: TestOutcome[]; caption: string }) {
  return (
    <div className="min-w-0 overflow-x-auto rounded-lg border border-border" tabIndex={0} role="region" aria-label={caption}>
      <table className="w-full min-w-[520px] text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-surface-2 text-xs text-fg-muted">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium">#</th>
            <th scope="col" className="px-3 py-2 font-medium">Result</th>
            <th scope="col" className="px-3 py-2 font-medium">Input</th>
            <th scope="col" className="px-3 py-2 font-medium">Expected</th>
            <th scope="col" className="px-3 py-2 font-medium">Your output</th>
          </tr>
        </thead>
        <tbody>
          {outcomes.map((o) => {
            const s = STATUS[o.status];
            const output =
              o.status === "error"
                ? `${o.error ?? "Error"}${o.line ? ` (line ${o.line})` : ""}`
                : o.status === "passed" || o.status === "failed"
                  ? (o.actualDisplay ?? formatValue(o.actual))
                  : "—";
            return (
              <tr key={o.index} className="border-t border-border align-top">
                <th scope="row" className="px-3 py-2 font-normal tabular-nums text-fg-muted">
                  {o.index + 1}
                </th>
                <td className={cn("whitespace-nowrap px-3 py-2 font-medium", s.cls)}>
                  <span className="inline-flex items-center gap-1.5">
                    <s.Icon className="h-4 w-4" aria-hidden />
                    {s.label}
                  </span>
                  {o.ms !== undefined && <span className="block text-xs font-normal text-fg-muted tabular-nums">{o.ms < 1 ? "<1" : Math.round(o.ms)} ms</span>}
                </td>
                <td className="max-w-[16rem] px-3 py-2 font-mono text-xs text-fg [overflow-wrap:anywhere]">{formatArgs(o.args)}</td>
                <td className="max-w-[12rem] px-3 py-2 font-mono text-xs text-fg [overflow-wrap:anywhere]">{formatValue(o.expected)}</td>
                <td className={cn("max-w-[14rem] px-3 py-2 font-mono text-xs [overflow-wrap:anywhere]", o.status === "passed" ? "text-fg" : o.status === "not-run" ? "text-fg-muted" : "text-danger")}>{output}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
