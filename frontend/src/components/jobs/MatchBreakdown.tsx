import { Check, Minus, Plus } from "lucide-react";
import { DIMENSION_LABEL } from "../../lib/jobsFormat";
import { scoreBand } from "../../lib/score";
import { cn } from "../../lib/cn";
import type { JobMatch, MatchDimension } from "../../types/jobs";

const ORDER: MatchDimension[] = ["skills", "experience", "role", "location", "salary", "workMode", "jobType"];

/** One bar per dimension that had data; the rest are listed as "not scored" with the reason. */
export function MatchBars({ match, compact = false }: { match: JobMatch; compact?: boolean }) {
  const scored = ORDER.filter((d) => match[d].score !== null);
  const excluded = ORDER.filter((d) => match[d].score === null);
  return (
    <div className="space-y-3">
      {scored.length > 0 && (
        <ul className="space-y-2.5" aria-label="Match by dimension">
          {scored.map((d) => {
            const dim = match[d];
            const score = dim.score as number;
            return (
              <li key={d}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="font-medium text-fg">
                    {DIMENSION_LABEL[d]} <span className="text-xs font-normal text-fg-subtle">· weight {dim.weight}</span>
                  </span>
                  <span className="tabular-nums text-fg" data-testid={`dim-${d}`}>
                    {score}%
                  </span>
                </div>
                <div
                  className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2"
                  role="meter"
                  aria-label={`${DIMENSION_LABEL[d]} match`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={score}
                >
                  <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${score}%`, background: scoreBand(score).color }} />
                </div>
                {!compact && <p className="mt-1 text-xs text-fg-muted">{dim.reason}</p>}
              </li>
            );
          })}
        </ul>
      )}
      {excluded.length > 0 && (
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-fg-subtle">Not scored (no data, so not guessed)</p>
          <ul className="mt-1.5 space-y-1" aria-label="Dimensions not scored">
            {excluded.map((d) => (
              <li key={d} className="flex gap-1.5 text-xs text-fg-muted">
                <Minus className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
                <span>
                  <span className="font-medium text-fg">{DIMENSION_LABEL[d]}:</span> {match[d].reason}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function SkillLists({ matched, missing }: { matched: string[]; missing: string[] }) {
  if (!matched.length && !missing.length) return <p className="text-sm text-fg-muted">The listing doesn't name skills we recognise.</p>;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <h4 className="text-sm font-medium text-fg">You have ({matched.length})</h4>
        <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Matched skills">
          {matched.length ? (
            matched.map((s) => (
              <li key={s} className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-medium text-success">
                <Check className="h-3 w-3" aria-hidden />
                {s}
              </li>
            ))
          ) : (
            <li className="text-sm text-fg-muted">None yet</li>
          )}
        </ul>
      </div>
      <div>
        <h4 className="text-sm font-medium text-fg">Missing ({missing.length})</h4>
        <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Missing skills">
          {missing.length ? (
            missing.map((s) => (
              <li key={s} className="inline-flex items-center gap-1 rounded-full bg-danger-soft px-2.5 py-0.5 text-xs font-medium text-danger">
                <Plus className="h-3 w-3" aria-hidden />
                {s}
              </li>
            ))
          ) : (
            <li className="text-sm text-fg-muted">Nothing missing</li>
          )}
        </ul>
      </div>
    </div>
  );
}

/** The full explanation, for the job detail page. */
export function MatchBreakdown({ match, className }: { match: JobMatch; className?: string }) {
  return (
    <div className={cn("space-y-5", className)}>
      <p className="text-sm text-fg">{match.recommendation}</p>
      {match.relevance?.capped && (
        <p className="rounded-lg bg-warning-soft px-3 py-2 text-xs text-warning">
          {match.relevance.reason} Practical fit (location, pay, work mode) can add at most 25 points on top of how relevant the role is.
        </p>
      )}
      <MatchBars match={match} />
      <SkillLists matched={match.skills.matched} missing={match.skills.missing} />
    </div>
  );
}
