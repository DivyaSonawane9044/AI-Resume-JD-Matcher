import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { motion } from "framer-motion";
import { Check, Crosshair, Info, Plus, X } from "lucide-react";
import { Container, PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { Card, CardDescription, CardTitle } from "../../components/ui/Card";
import { FormAlert } from "../../components/ui/Alert";
import { fieldClasses } from "../../components/ui/Input";
import { Skeleton } from "../../components/ui/Skeleton";
import { DemoDataBadge } from "../../components/analysis/DemoDataBadge";
import { Divya } from "../../components/divya/Divya";
import { PositionFitChart } from "../../components/career/PositionFitChart";
import { useLatestPosition, useRoleOptions, useRunPosition } from "../../hooks/career/usePosition";
import { cn } from "../../lib/cn";
import { errorMessage } from "../../lib/errors";
import { fadeUp, staggerContainer } from "../../lib/motion";
import { formatDate } from "../../lib/score";
import type { PositionReport, RoleFit } from "../../types/career/position";

const MAX_ROLES = 5;
const NOTE = "How your profile matches each role's common requirements. Not a ranking against other candidates.";
const SOURCE_LABEL = { profile: "profile skills", projects: "projects", resume: "resume" } as const;
const EXPERIENCE_LABEL = {
  unknown: "Add your years of experience to your profile to include it.",
  below: "Below the usual range for this role",
  within: "Within the usual range",
  above: "Above the usual range",
} as const;

export default function PositionAI() {
  const latest = useLatestPosition();

  return (
    <Container>
      <PageHeader
        title="Position AI"
        description="See how your skills and experience line up with the roles you're aiming for, what backs it up, and what to learn next."
      />
      <p className="mb-6 flex items-start gap-2 rounded-lg border border-border bg-surface-2 px-3.5 py-3 text-sm text-fg">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-fg-muted" aria-hidden />
        {NOTE}
      </p>
      {latest.isPending ? (
        <div className="space-y-4" aria-busy="true">
          <Skeleton className="h-28" />
          <Skeleton className="h-64" />
        </div>
      ) : (
        <PositionView report={latest.data ?? null} />
      )}
    </Container>
  );
}

function PositionView({ report }: { report: PositionReport | null }) {
  const [roles, setRoles] = useState<string[]>(() => report?.targetRoles ?? []);
  const run = useRunPosition();
  const shown = run.data?.report ?? report;

  return (
    <motion.div variants={staggerContainer(0.06)} initial="initial" animate="animate" className="space-y-6">
      <motion.div variants={fadeUp}>
        <RolePicker roles={roles} onChange={setRoles} onRun={() => run.mutate(roles)} running={run.isPending} error={errorMessage(run.error)} />
      </motion.div>

      {shown ? (
        <>
          <motion.div variants={fadeUp}>
            <SummaryCard report={shown} />
          </motion.div>
          <motion.div variants={fadeUp} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
            <section aria-labelledby="fit-heading" className="min-w-0 space-y-4">
              <h2 id="fit-heading" className="text-lg font-semibold tracking-tight text-fg">
                Your roles
              </h2>
              {shown.roles.map((r) => (
                <FitCard key={r.input} fit={r} />
              ))}
            </section>
            <aside className="min-w-0 space-y-6">
              <PositionFitChart roles={shown.roles} />
              <BestFitList report={shown} onAdd={(title) => setRoles((cur) => (cur.includes(title) || cur.length >= MAX_ROLES ? cur : [...cur, title]))} />
            </aside>
          </motion.div>
        </>
      ) : (
        <motion.div variants={fadeUp}>
          <Card className="flex flex-col items-center gap-4 py-10 text-center">
            <Divya mood="encouraging" size={88} decorative />
            <p className="max-w-md text-sm text-fg-muted">
              Pick up to five roles, or leave it empty to use the target roles from your profile. I'll compare your profile skills, projects and latest resume with
              what each role usually asks for.
            </p>
          </Card>
        </motion.div>
      )}
    </motion.div>
  );
}

/* ─── Role picker ───────────────────────────────────────────────────────────── */

function RolePicker({
  roles,
  onChange,
  onRun,
  running,
  error,
}: {
  roles: string[];
  onChange: (r: string[]) => void;
  onRun: () => void;
  running: boolean;
  error: string | null;
}) {
  const options = useRoleOptions();
  const [custom, setCustom] = useState("");
  const full = roles.length >= MAX_ROLES;
  const has = (t: string) => roles.some((r) => r.toLowerCase() === t.toLowerCase());
  const toggle = (t: string) => onChange(has(t) ? roles.filter((r) => r.toLowerCase() !== t.toLowerCase()) : full ? roles : [...roles, t]);
  const customRoles = roles.filter((r) => !options.data?.some((o) => o.title.toLowerCase() === r.toLowerCase()));

  function addCustom(e: FormEvent) {
    e.preventDefault();
    const v = custom.trim();
    if (v.length < 2 || has(v) || full) return;
    onChange([...roles, v]);
    setCustom("");
  }

  return (
    <Card>
      <CardTitle>Roles to check</CardTitle>
      <CardDescription>
        {roles.length ? `${roles.length} of ${MAX_ROLES} picked.` : "None picked: I'll use the target roles from your profile."}
      </CardDescription>

      {customRoles.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Your own roles">
          {customRoles.map((r) => (
            <li key={r}>
              <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft py-1 pl-3 pr-1 text-sm text-accent-text">
                {r}
                <button
                  type="button"
                  onClick={() => toggle(r)}
                  className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-surface"
                  aria-label={`Remove ${r}`}
                >
                  <X className="h-3.5 w-3.5" aria-hidden />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Common roles">
        {options.isPending
          ? [0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-8 w-28 rounded-full" />)
          : options.data?.map((o) => {
              const on = has(o.title);
              return (
                <button
                  key={o.id}
                  type="button"
                  aria-pressed={on}
                  disabled={!on && full}
                  onClick={() => toggle(o.title)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors disabled:opacity-50",
                    on ? "border-transparent bg-accent text-accent-fg" : "border-border bg-surface text-fg hover:border-border-strong hover:bg-surface-2",
                  )}
                >
                  {on && <Check className="h-3.5 w-3.5" aria-hidden />}
                  {o.title}
                </button>
              );
            })}
      </div>

      <form onSubmit={addCustom} className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <label htmlFor="custom-role" className="mb-1.5 block text-sm font-medium text-fg">
            Another role
          </label>
          <input
            id="custom-role"
            value={custom}
            maxLength={80}
            onChange={(e) => setCustom(e.target.value)}
            placeholder="e.g. Salesforce Developer"
            className={cn(fieldClasses, "border-border")}
          />
        </div>
        <Button type="submit" variant="secondary" disabled={full || custom.trim().length < 2} leftIcon={<Plus className="h-4 w-4" aria-hidden />}>
          Add role
        </Button>
      </form>

      <div className="mt-5">
        <FormAlert message={error} />
        <Button variant="brand" onClick={onRun} loading={running} leftIcon={<Crosshair className="h-4 w-4" aria-hidden />}>
          Estimate my fit
        </Button>
      </div>
    </Card>
  );
}

/* ─── Summary ───────────────────────────────────────────────────────────────── */

function SummaryCard({ report }: { report: PositionReport }) {
  const { text, strengths, nextSteps } = report.summary;
  return (
    <Card>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <Divya mood="happy" size={72} decorative className="shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle>Divya's take</CardTitle>
            {report.source === "mock" && <DemoDataBadge reason={report.mockReason} />}
            <span className="text-xs text-fg-subtle">{formatDate(report.createdAt)}</span>
          </div>
          <p className="mt-2 text-sm text-fg">{text}</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {strengths.length > 0 && (
              <div>
                <h3 className="text-sm font-medium text-fg">What backs you up</h3>
                <ul className="mt-2 space-y-1.5 text-sm text-fg-muted">
                  {strengths.map((s) => (
                    <li key={s} className="flex gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {nextSteps.length > 0 && (
              <div>
                <h3 className="text-sm font-medium text-fg">Next steps</h3>
                <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-fg-muted">
                  {nextSteps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}

/* ─── One role ──────────────────────────────────────────────────────────────── */

function Meter({ label, value, detail }: { label: string; value: number; detail: string }) {
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="text-fg-muted">{label}</span>
        <span className="tabular-nums text-fg">{detail}</span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        aria-valuetext={detail}
        className="mt-1 h-2 w-full overflow-hidden rounded-full bg-surface-2"
      >
        <div className="h-full rounded-full bg-chart-1" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

function FitCard({ fit }: { fit: RoleFit }) {
  if (!fit.known || fit.fit === null) {
    return (
      <Card>
        <CardTitle>{fit.title}</CardTitle>
        <p className="mt-2 text-sm text-fg-muted">
          I don't have a requirement set for this role yet, and there aren't enough current listings to build one, so I won't guess. Try a more common name for
          it, or pick a role from the list.
        </p>
      </Card>
    );
  }
  const core = fit.evidence.filter((e) => e.kind === "core");
  const nice = fit.evidence.filter((e) => e.kind === "nice");
  const exp = fit.experience;

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <CardTitle>{fit.title}</CardTitle>
          {fit.input.toLowerCase() !== fit.title.toLowerCase() && <p className="text-xs text-fg-subtle">You asked for "{fit.input}"</p>}
          <p className="mt-1 text-xs text-fg-muted">
            {fit.requirementsFrom === "listings" && fit.market
              ? `Requirements from ${fit.market.listingCount} current listings`
              : "Requirements: what this role commonly asks for"}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs font-medium text-fg-muted">Fit estimate</p>
          <p className="text-3xl font-semibold tabular-nums text-fg">
            {fit.fit}
            <span className="text-base text-fg-muted">%</span>
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Meter label="Core skills" value={fit.core.percent} detail={`${fit.core.matched} of ${fit.core.total}`} />
        <Meter label="Nice-to-have" value={fit.niceToHave.percent} detail={`${fit.niceToHave.matched} of ${fit.niceToHave.total}`} />
        <div className="min-w-0 text-xs">
          <p className="text-fg-muted">Experience</p>
          <p className="mt-1 text-fg">
            {exp.band ? `Usually ${exp.band.min}–${exp.band.max} yrs` : "No usual range"}
            {exp.years !== null ? ` · you: ${exp.years}` : ""}
          </p>
          <p className="text-fg-subtle">{EXPERIENCE_LABEL[exp.status]}</p>
        </div>
      </div>

      {fit.evidence.length > 0 && (
        <div className="mt-5">
          <h3 className="text-sm font-medium text-fg">Evidence</h3>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {[...core, ...nice].map((e) => (
              <li key={e.skill}>
                <Badge tone="success" title={`${e.matchedAs}: found in your ${SOURCE_LABEL[e.source]}`}>
                  <Check className="h-3 w-3" aria-hidden />
                  {e.matchedAs}
                  <span className="text-[10px] opacity-80">· {SOURCE_LABEL[e.source]}</span>
                </Badge>
              </li>
            ))}
          </ul>
        </div>
      )}

      {fit.gaps.length > 0 && (
        <div className="mt-5">
          <h3 className="text-sm font-medium text-fg">Gaps{fit.gaps.some((g) => g.demand !== null) ? ", by demand in current listings" : ""}</h3>
          <ul className="mt-2 divide-y divide-border rounded-lg border border-border">
            {fit.gaps.slice(0, 8).map((g) => (
              <li key={g.skill} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                <span className="min-w-0 text-fg">
                  {g.skill} <span className="text-xs text-fg-subtle">({g.kind === "core" ? "core" : "nice-to-have"})</span>
                </span>
                <span className="flex items-center gap-3">
                  {g.demand !== null && <span className="text-xs tabular-nums text-fg-muted">{g.demand}% of listings</span>}
                  <Link to="/roadmap" className="text-xs font-medium text-accent-text underline-offset-4 hover:underline">
                    Plan it<span className="sr-only"> ({g.skill}) in your roadmap</span>
                  </Link>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {fit.market && fit.requirementsFrom === "role_profile" && (
        <p className="mt-4 text-xs text-fg-muted">
          Most requested in {fit.market.listingCount} current listings:{" "}
          {fit.market.topSkills
            .slice(0, 6)
            .map((s) => `${s.skill} ${s.share}%${s.youHave ? " (you have it)" : ""}`)
            .join(", ")}
          .
        </p>
      )}
    </Card>
  );
}

/* ─── Best fit across all roles ─────────────────────────────────────────────── */

function BestFitList({ report, onAdd }: { report: PositionReport; onAdd: (title: string) => void }) {
  const any = report.bestFit.some((b) => b.fit > 0);
  return (
    <Card>
      <CardTitle>Roles that fit you best</CardTitle>
      <CardDescription>Every role we have a requirement set for, scored against the same profile.</CardDescription>
      {any ? (
        <ol className="mt-4 space-y-3">
          {report.bestFit.map((b) => (
            <li key={b.roleId} className="min-w-0">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="min-w-0 truncate text-fg">{b.title}</span>
                <span className="shrink-0 tabular-nums font-medium text-fg">{b.fit}%</span>
              </div>
              <div className="mt-1 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2" aria-hidden>
                  <div className="h-full rounded-full bg-chart-1" style={{ width: `${b.fit}%` }} />
                </div>
                <button type="button" onClick={() => onAdd(b.title)} className="text-xs font-medium text-accent-text underline-offset-4 hover:underline">
                  Check<span className="sr-only"> {b.title}</span>
                </button>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-4 text-sm text-fg-muted">
          No skills found yet. <Link to="/profile" className="font-medium text-accent-text underline-offset-4 hover:underline">Add skills to your profile</Link> or run
          a resume analysis.
        </p>
      )}
    </Card>
  );
}
