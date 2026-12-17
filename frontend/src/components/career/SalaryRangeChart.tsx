import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ChartBar, Table2 } from "lucide-react";
import { Card, CardDescription, CardTitle } from "../ui/Card";
import { Button } from "../ui/Button";
import { formatMoney, rangePositions } from "../../lib/career/salary";
import type { SalaryReport } from "../../types/career/kit";

type Range = { min: number; p25: number; median: number; p75: number; max: number };

/**
 * Yearly pay spread: a min→max track with the middle half (p25–p75) filled and the median marked.
 * Experience bands share the same scale below it. A table view lists every value.
 */
export function SalaryRangeChart({ report }: { report: SalaryReport & { p25: number; median: number; p75: number; min: number; max: number } }) {
  const [showTable, setShowTable] = useState(false);
  const money = (n: number) => formatMoney(n, report.currency);
  const overall: Range = report;
  const label = `Yearly pay in ${report.currency}: middle half ${money(report.p25)} to ${money(report.p75)}, median ${money(report.median)}, from ${report.count} listings. Use the Table button for every value.`;

  return (
    <Card>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <CardTitle>Yearly pay range</CardTitle>
          <CardDescription>
            The bar spans the lowest to highest listing; the filled part is the middle half, the line is the median.
          </CardDescription>
        </div>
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

      {showTable ? (
        <div className="relative mt-5 overflow-x-auto">
          <table className="w-full min-w-[420px] text-left text-sm">
            <caption className="sr-only">Yearly pay in {report.currency} by group</caption>
            <thead className="text-fg-muted">
              <tr className="border-b border-border">
                <th scope="col" className="py-2 font-medium">Group</th>
                <th scope="col" className="py-2 text-right font-medium">Listings</th>
                <th scope="col" className="py-2 text-right font-medium">25th pct</th>
                <th scope="col" className="py-2 text-right font-medium">Median</th>
                <th scope="col" className="py-2 text-right font-medium">75th pct</th>
              </tr>
            </thead>
            <tbody>
              {[{ band: "All listings", ...report }, ...report.byExperience].map((r) => (
                <tr key={r.band} className="border-b border-border last:border-0">
                  <th scope="row" className="py-2 font-normal text-fg">{r.band}</th>
                  <td className="py-2 text-right tabular-nums text-fg-muted">{r.count}</td>
                  <td className="py-2 text-right tabular-nums text-fg">{money(r.p25)}</td>
                  <td className="py-2 text-right font-medium tabular-nums text-fg">{money(r.median)}</td>
                  <td className="py-2 text-right tabular-nums text-fg">{money(r.p75)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-fg-muted">
            Lowest {money(report.min)} · highest {money(report.max)}
          </p>
        </div>
      ) : (
        <div className="mt-6">
          <div role="img" aria-label={label}>
            <RangeTrack range={overall} domain={overall} height="h-4" />
            <div className="mt-1.5 flex justify-between text-xs tabular-nums text-fg-muted" aria-hidden>
              <span>{money(report.min)}</span>
              <span>{money(report.max)}</span>
            </div>
          </div>
          <dl className="mt-5 grid grid-cols-3 gap-2 text-center sm:gap-4">
            <Stat label="25th percentile" value={money(report.p25)} />
            <Stat label="Median" value={money(report.median)} strong />
            <Stat label="75th percentile" value={money(report.p75)} />
          </dl>

          {report.byExperience.length > 0 && (
            <div className="mt-8">
              <h3 className="text-sm font-medium text-fg">By stated experience</h3>
              <ul className="mt-3 space-y-3">
                {report.byExperience.map((b) => (
                  <li key={b.band} className="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-3 text-sm">
                    <span className="text-fg-muted">{b.band}</span>
                    <RangeTrack range={{ ...b, min: b.p25, max: b.p75 }} domain={overall} height="h-2.5" bandOnly />
                    <span className="tabular-nums text-fg">
                      {money(b.median)}
                      <span className="sr-only"> median, middle half {money(b.p25)} to {money(b.p75)}, {b.count} listings</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

function Stat({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="min-w-0 rounded-lg bg-surface-2 px-2 py-3">
      <dt className="text-xs text-fg-muted">{label}</dt>
      <dd className={strong ? "mt-1 truncate text-lg font-semibold tabular-nums text-fg" : "mt-1 truncate font-medium tabular-nums text-fg"}>{value}</dd>
    </div>
  );
}

/** A track spanning `domain` with the p25–p75 band filled and a median tick. */
function RangeTrack({ range, domain, height, bandOnly = false }: { range: Range; domain: Range; height: string; bandOnly?: boolean }) {
  const reduce = useReducedMotion();
  const span = domain.max - domain.min;
  const at = (v: number) => (span > 0 ? Math.min(100, Math.max(0, ((v - domain.min) / span) * 100)) : 50);
  const pos = bandOnly ? { p25: at(range.p25), median: at(range.median), p75: at(range.p75) } : rangePositions(range);
  const width = Math.max(pos.p75 - pos.p25, 1.5);

  return (
    <div className={`relative w-full rounded-full bg-surface-2 ${height}`} aria-hidden>
      <motion.div
        className="absolute inset-y-0 rounded-full bg-chart-1/70"
        style={{ left: `${pos.p25}%`, width: `${width}%`, transformOrigin: "left center" }}
        initial={reduce ? false : { scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      />
      <div
        className="absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-full bg-fg"
        style={{ left: `${pos.median}%` }}
      />
    </div>
  );
}
