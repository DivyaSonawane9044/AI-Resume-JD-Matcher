import { Trophy } from "lucide-react";
import { cn } from "../../lib/cn";
import { formatRowValue } from "../../lib/career/offers";
import type { ComparisonRow } from "../../types/career/writing";

/**
 * Side-by-side numbers. The best value per row gets a tinted cell AND a trophy icon + "Best" label,
 * so it never relies on colour alone. Rows where "better" depends on the person aren't marked.
 */
export function OfferComparisonTable({ companies, rows }: { companies: string[]; rows: ComparisonRow[] }) {
  return (
    <div className="-mx-1 overflow-x-auto px-1" role="region" aria-label="Offer comparison table" tabIndex={0}>
      <table className="w-full min-w-[520px] border-separate border-spacing-0 text-sm">
        <caption className="sr-only">Offer comparison. The best value in each row is marked "Best".</caption>
        <thead>
          <tr>
            <th scope="col" className="sticky left-0 z-10 border-b border-border bg-surface px-3 py-2.5 text-left font-medium text-fg-muted">
              <span className="sr-only">Measure</span>
            </th>
            {companies.map((c, i) => (
              <th key={`${c}-${i}`} scope="col" className="border-b border-border px-3 py-2.5 text-right font-semibold text-fg">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <th scope="row" className="sticky left-0 z-10 border-b border-border bg-surface px-3 py-2.5 text-left font-medium text-fg">
                {row.label}
                {row.better === "lower" && <span className="ml-1 text-xs font-normal text-fg-muted">(lower is better)</span>}
              </th>
              {row.values.map((v, i) => {
                const best = row.bestIndices.includes(i);
                return (
                  <td
                    key={i}
                    data-best={best || undefined}
                    className={cn("border-b border-border px-3 py-2.5 text-right tabular-nums", best ? "bg-success-soft font-semibold text-success" : "text-fg")}
                  >
                    <span className="inline-flex items-center justify-end gap-1.5">
                      {best && <Trophy className="h-3.5 w-3.5 shrink-0" aria-hidden />}
                      {formatRowValue(row, v)}
                    </span>
                    {best && <span className="block text-[11px] font-medium uppercase tracking-wide">Best</span>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
