import { useMemo, useState } from "react";
import { Link } from "react-router";
import { motion } from "framer-motion";
import { CheckCircle2, Circle, CircleDot, Flame, SquareTerminal, Trophy } from "lucide-react";
import { Container, PageHeader } from "../../components/layout/PageHeader";
import { Card } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { EmptyState } from "../../components/ui/EmptyState";
import { Skeleton } from "../../components/ui/Skeleton";
import { fieldClasses } from "../../components/ui/Input";
import { buttonClasses } from "../../components/ui/buttonStyles";
import { Divya } from "../../components/divya/Divya";
import { DifficultyBadge } from "../../components/career/code/DifficultyBadge";
import { useCodeStats, useProblems } from "../../hooks/career/useCode";
import { cn } from "../../lib/cn";
import { errorMessage } from "../../lib/errors";
import { fadeUp, staggerContainer } from "../../lib/motion";
import { formatDate } from "../../lib/score";
import { DIFFICULTIES, DIFFICULTY_LABELS, PROBLEM_TAGS, TAG_LABELS, type CodeStats, type Difficulty, type ProblemSummary, type ProblemTag } from "../../types/career/code";

type StatusFilter = "all" | "solved" | "attempted" | "todo";
const STATUS_LABELS: Record<StatusFilter, string> = { all: "All", solved: "Solved", attempted: "Attempted, not solved", todo: "Not started" };

const BAR: Record<Difficulty, string> = { easy: "bg-success", medium: "bg-warning", hard: "bg-danger" };

export default function CodeQuest() {
  const problems = useProblems();
  const stats = useCodeStats();
  const [query, setQuery] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty | "all">("all");
  const [tag, setTag] = useState<ProblemTag | "all">("all");
  const [status, setStatus] = useState<StatusFilter>("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (problems.data ?? []).filter(
      (p) =>
        (difficulty === "all" || p.difficulty === difficulty) &&
        (tag === "all" || p.tags.includes(tag)) &&
        (status === "all" || (status === "solved" ? p.solved : status === "attempted" ? p.attempted && !p.solved : !p.attempted)) &&
        (!q || p.title.toLowerCase().includes(q) || p.tags.some((t) => TAG_LABELS[t].toLowerCase().includes(q))),
    );
  }, [problems.data, query, difficulty, tag, status]);

  const filtersActive = query || difficulty !== "all" || tag !== "all" || status !== "all";
  const clear = () => {
    setQuery("");
    setDifficulty("all");
    setTag("all");
    setStatus("all");
  };

  return (
    <Container>
      <PageHeader
        title="Code Quest"
        description="Original JavaScript practice problems, from warm-ups to interview-hard. Your code runs safely in your own browser; we only keep your progress."
        actions={
          <Link to="/code-lab" className={buttonClasses({ variant: "secondary" })}>
            <SquareTerminal className="h-4 w-4" aria-hidden />
            Open Code Lab
          </Link>
        }
      />

      <motion.div variants={staggerContainer(0.06)} initial="initial" animate="animate" className="space-y-6">
        <motion.div variants={fadeUp}>
          <StatsHeader stats={stats.data} loading={stats.isPending} />
        </motion.div>

        <motion.section variants={fadeUp} aria-labelledby="cq-problems" className="min-w-0">
          <h2 id="cq-problems" className="sr-only">
            Problems
          </h2>
          <Card className="p-4 sm:p-5">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="sm:col-span-2 lg:col-span-1">
                <label htmlFor="cq-search" className="mb-1.5 block text-sm font-medium text-fg">
                  Search
                </label>
                <input id="cq-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Title or topic" className={cn(fieldClasses, "border-border")} />
              </div>
              <Select id="cq-difficulty" label="Difficulty" value={difficulty} onChange={(v) => setDifficulty(v as Difficulty | "all")} options={[["all", "All"], ...DIFFICULTIES.map((d) => [d, DIFFICULTY_LABELS[d]] as [string, string])]} />
              <Select id="cq-tag" label="Topic" value={tag} onChange={(v) => setTag(v as ProblemTag | "all")} options={[["all", "All topics"], ...PROBLEM_TAGS.map((t) => [t, TAG_LABELS[t]] as [string, string])]} />
              <Select id="cq-status" label="Status" value={status} onChange={(v) => setStatus(v as StatusFilter)} options={Object.entries(STATUS_LABELS)} />
            </div>
          </Card>

          <div className="mt-4">
            {problems.isPending ? (
              <div className="space-y-2" aria-busy="true">
                {[0, 1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-16" />
                ))}
              </div>
            ) : problems.isError ? (
              <p role="alert" className="text-sm text-danger">
                {errorMessage(problems.error) ?? "Couldn't load the problems."}
              </p>
            ) : filtered.length ? (
              <>
                <p className="mb-2 text-sm text-fg-muted" aria-live="polite">
                  {filtered.length} of {problems.data.length} problems
                </p>
                <ul className="space-y-2">
                  {filtered.map((p) => (
                    <ProblemRow key={p.slug} problem={p} />
                  ))}
                </ul>
              </>
            ) : (
              <EmptyState
                illustration={<Divya mood="encouraging" size={72} />}
                title="No problems match"
                description="Try another topic or difficulty."
                action={
                  filtersActive ? (
                    <button type="button" onClick={clear} className={buttonClasses({ variant: "secondary" })}>
                      Clear filters
                    </button>
                  ) : undefined
                }
              />
            )}
          </div>
        </motion.section>
      </motion.div>
    </Container>
  );
}

function Select({ id, label, value, onChange, options }: { id: string; label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-fg">
        {label}
      </label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={cn(fieldClasses, "border-border")}>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </div>
  );
}

function ProblemRow({ problem: p }: { problem: ProblemSummary }) {
  const state = p.solved ? "Solved" : p.attempted ? "Attempted" : "Not started";
  return (
    <li>
      <Link
        to={`/code/${p.slug}`}
        className="group flex min-w-0 items-center gap-3 rounded-card border border-border bg-surface px-4 py-3 shadow-card transition-[border-color,box-shadow] duration-150 hover:border-border-strong hover:shadow-pop motion-reduce:transition-none"
      >
        {p.solved ? (
          <CheckCircle2 className="h-5 w-5 shrink-0 text-success" aria-label={state} />
        ) : p.attempted ? (
          <CircleDot className="h-5 w-5 shrink-0 text-warning" aria-label={state} />
        ) : (
          <Circle className="h-5 w-5 shrink-0 text-fg-subtle" aria-label={state} />
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium text-fg group-hover:text-accent-text">
            <span className="mr-1.5 tabular-nums text-fg-muted">{p.id}.</span>
            {p.title}
          </span>
          <span className="mt-0.5 block truncate text-xs text-fg-muted">{p.tags.map((t) => TAG_LABELS[t]).join(" · ")}</span>
        </span>
        <DifficultyBadge difficulty={p.difficulty} className="shrink-0" />
      </Link>
    </li>
  );
}

function StatsHeader({ stats, loading }: { stats: CodeStats | undefined; loading: boolean }) {
  if (loading) return <Skeleton className="h-36" />;
  if (!stats) return null;
  const mood = stats.solved.total === 0 ? "waving" : stats.streakDays >= 3 ? "happy" : "encouraging";
  const message =
    stats.solved.total === 0
      ? "Start with an easy one: the warm-ups build the habits the hard ones need."
      : stats.streakDays >= 3
        ? `${stats.streakDays} days in a row. That's how it sticks!`
        : "Nice progress. A problem a day keeps the streak alive.";

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1fr_1.3fr]">
      <Card className="p-5">
        <div className="flex items-center gap-2 text-sm font-medium text-fg-muted">
          <Trophy className="h-4 w-4" aria-hidden />
          Solved
        </div>
        <p className="mt-1 text-3xl font-semibold tabular-nums text-fg">
          {stats.solved.total}
          <span className="text-base font-normal text-fg-muted"> / {stats.totals.total}</span>
        </p>
        <dl className="mt-3 space-y-1.5">
          {DIFFICULTIES.map((d) => (
            <div key={d} className="grid grid-cols-[4.5rem_1fr_3.5rem] items-center gap-2 text-xs">
              <dt className="text-fg-muted">{DIFFICULTY_LABELS[d]}</dt>
              <span className="h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
                <span className={cn("block h-full rounded-full", BAR[d])} style={{ width: `${stats.totals[d] ? (stats.solved[d] / stats.totals[d]) * 100 : 0}%` }} />
              </span>
              <dd className="text-right tabular-nums text-fg">
                {stats.solved[d]}/{stats.totals[d]}
              </dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card className="p-5">
        <div className="flex items-center gap-2 text-sm font-medium text-fg-muted">
          <Flame className="h-4 w-4" aria-hidden />
          Practice streak
        </div>
        <p className="mt-1 text-3xl font-semibold tabular-nums text-fg">
          {stats.streakDays}
          <span className="text-base font-normal text-fg-muted"> {stats.streakDays === 1 ? "day" : "days"}</span>
        </p>
        <p className="mt-3 text-xs text-fg-muted">
          {stats.submissions} {stats.submissions === 1 ? "submission" : "submissions"} · {stats.attempted} {stats.attempted === 1 ? "problem" : "problems"} tried
        </p>
        <div className="mt-3 flex items-start gap-2">
          <Divya mood={mood} size={36} decorative />
          <p className="text-xs text-fg">{message}</p>
        </div>
      </Card>

      <Card className="min-w-0 p-5">
        <h2 className="text-sm font-medium text-fg-muted">Recent submissions</h2>
        {stats.recent.length ? (
          <ul className="mt-2 divide-y divide-border">
            {stats.recent.slice(0, 5).map((r) => (
              <li key={r.id} className="flex items-center gap-2 py-1.5 text-sm">
                <Link to={`/code/${r.slug}`} className="min-w-0 flex-1 truncate text-fg hover:text-accent-text hover:underline">
                  {r.title}
                </Link>
                <Badge tone={r.accepted ? "success" : "neutral"} className="shrink-0 tabular-nums">
                  {r.passed}/{r.total}
                </Badge>
                <span className="hidden shrink-0 text-xs text-fg-muted sm:inline">{formatDate(r.createdAt, { day: "numeric", month: "short" })}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-fg-muted">Your submissions will show up here.</p>
        )}
      </Card>
    </div>
  );
}
