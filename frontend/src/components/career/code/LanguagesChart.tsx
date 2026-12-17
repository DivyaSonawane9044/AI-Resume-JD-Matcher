import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ChartBar, Table2 } from "lucide-react";
import { Button } from "../../ui/Button";
import { ease } from "../../../lib/motion";

type Row = { language: string; repos: number };

/**
 * GitHub top languages by number of the user's own repos: a ranked bar list in the accent colour,
 * with a table view carrying the same numbers (and percentages) for screen readers and precision.
 */
export function LanguagesChart({ languages, reposAnalysed }: { languages: Row[]; reposAnalysed: number }) {
  const [showTable, setShowTable] = useState(false);
  const reduce = useReducedMotion();
  const max = Math.max(1, ...languages.map((l) => l.repos));
  const pct = (n: number) => (reposAnalysed ? Math.round((n / reposAnalysed) * 100) : 0);
  const summary = `Top languages by repository count: ${languages.map((l) => `${l.language} ${l.repos}`).join(", ")}.`;

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-fg">Top languages</h4>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setShowTable((s) => !s)}
          aria-pressed={showTable}
          leftIcon={showTable ? <ChartBar className="h-4 w-4" aria-hidden /> : <Table2 className="h-4 w-4" aria-hidden />}
        >
          {showTable ? "Chart" : "Table"}
        </Button>
      </div>
      <p className="text-xs text-fg-muted">Main language of your {reposAnalysed} most recently updated own repositories (forks excluded).</p>

      {showTable ? (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Top languages by repository count</caption>
            <thead className="text-fg-muted">
              <tr className="border-b border-border">
                <th scope="col" className="py-1.5 font-medium">Language</th>
                <th scope="col" className="py-1.5 text-right font-medium">Repos</th>
                <th scope="col" className="py-1.5 text-right font-medium">Share</th>
              </tr>
            </thead>
            <tbody>
              {languages.map((l) => (
                <tr key={l.language} className="border-b border-border last:border-0">
                  <th scope="row" className="py-1.5 font-normal text-fg">{l.language}</th>
                  <td className="py-1.5 text-right tabular-nums text-fg">{l.repos}</td>
                  <td className="py-1.5 text-right tabular-nums text-fg-muted">{pct(l.repos)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <ul className="mt-3 space-y-2" role="img" aria-label={summary}>
          {languages.map((l, i) => (
            <li key={l.language} className="grid grid-cols-[minmax(0,7rem)_1fr_2rem] items-center gap-2 text-sm" aria-hidden>
              <span className="truncate text-fg">{l.language}</span>
              <span className="h-2.5 overflow-hidden rounded-full bg-surface-2">
                <motion.span
                  className="block h-full rounded-full bg-accent"
                  initial={reduce ? false : { width: 0 }}
                  animate={{ width: `${(l.repos / max) * 100}%` }}
                  transition={{ duration: 0.35, ease, delay: reduce ? 0 : i * 0.03 }}
                />
              </span>
              <span className="text-right tabular-nums text-fg-muted">{l.repos}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
