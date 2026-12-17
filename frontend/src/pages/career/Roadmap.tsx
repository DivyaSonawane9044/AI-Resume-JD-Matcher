import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { motion } from "framer-motion";
import { Map as MapIcon, Sparkles } from "lucide-react";
import { Container, PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/Button";
import { buttonClasses } from "../../components/ui/buttonStyles";
import { Card, CardDescription, CardTitle } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { FormAlert } from "../../components/ui/Alert";
import { Input, fieldClasses } from "../../components/ui/Input";
import { Skeleton } from "../../components/ui/Skeleton";
import { DemoDataBadge } from "../../components/analysis/DemoDataBadge";
import { Divya } from "../../components/divya/Divya";
import { MAX_SKILLS, SkillGapList } from "../../components/career/SkillGapList";
import { RoadmapSkillCard } from "../../components/career/RoadmapSkillCard";
import { useCreateRoadmap, useRoadmap, useSkillGaps, useUpdateSkillStatus } from "../../hooks/career/useRoadmap";
import { useToast } from "../../hooks/useToast";
import { loadTaskChecks, saveTaskChecks } from "../../lib/career/taskChecks";
import { cn } from "../../lib/cn";
import { errorMessage, fieldErrors } from "../../lib/errors";
import { fadeUp, staggerContainer } from "../../lib/motion";
import { formatDate } from "../../lib/score";
import type { ImprovedAnalysis, Roadmap as RoadmapT, SkillStatus } from "../../types/career/roadmap";

const TIPS = [
  "Pick two or three skills that keep showing up. Depth beats a long list.",
  "Be honest about your hours. A plan you can keep is better than an ambitious one.",
  "Build something small with each skill, so you have a real example for interviews.",
  "Only add a skill to your resume once you can talk about how you used it.",
];

export default function Roadmap() {
  const [targetJds, setTargetJds] = useState<string[]>([]);
  const gaps = useSkillGaps(targetJds);
  const roadmap = useRoadmap();

  return (
    <Container>
      <PageHeader
        title="Skill roadmap"
        description="The skills your target jobs keep asking for, ranked by how often and how recently they were missing, turned into a free week-by-week plan."
      />
      <motion.div variants={staggerContainer(0.06)} initial="initial" animate="animate" className="grid gap-6 lg:grid-cols-[400px_1fr]">
        <motion.div variants={fadeUp}>
          <PlanBuilder gaps={gaps} onTargetJds={setTargetJds} hasTargetJds={targetJds.length > 0} />
        </motion.div>
        <motion.section variants={fadeUp} aria-labelledby="roadmap-plan" className="min-w-0">
          <h2 id="roadmap-plan" className="sr-only">
            Your plan
          </h2>
          {roadmap.isPending ? (
            <div className="space-y-4" aria-busy="true">
              <Skeleton className="h-16" />
              <Skeleton className="h-64" />
            </div>
          ) : roadmap.isError ? (
            <p role="alert" className="text-sm text-danger">
              Couldn't load your roadmap. Refresh to try again.
            </p>
          ) : roadmap.data ? (
            <RoadmapPlan key={roadmap.data.id} roadmap={roadmap.data} />
          ) : (
            <EmptyState
              illustration={<Divya mood="encouraging" size={96} />}
              title="No plan yet"
              description="Choose up to six skills on the left and I'll put together a free, week-by-week plan. A few tips first:"
              action={
                <ul className="max-w-md space-y-2 text-left text-sm text-fg">
                  {TIPS.map((t) => (
                    <li key={t} className="flex gap-2">
                      <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-accent-text" aria-hidden />
                      {t}
                    </li>
                  ))}
                </ul>
              }
            />
          )}
        </motion.section>
      </motion.div>
    </Container>
  );
}

function PlanBuilder({
  gaps,
  onTargetJds,
  hasTargetJds,
}: {
  gaps: ReturnType<typeof useSkillGaps>;
  onTargetJds: (jds: string[]) => void;
  hasTargetJds: boolean;
}) {
  const create = useCreateRoadmap();
  const toast = useToast();
  const [selected, setSelected] = useState<string[] | null>(null);
  const [targetRole, setTargetRole] = useState("");
  const [hours, setHours] = useState("6");
  const [jdDraft, setJdDraft] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  const list = gaps.data?.gaps ?? [];
  // Pre-select the top three gaps until the user makes their own choice.
  const chosen = selected ?? list.slice(0, 3).map((g) => g.name);
  const serverErrors = fieldErrors(create.error);

  function toggle(name: string) {
    setSelected(chosen.includes(name) ? chosen.filter((n) => n !== name) : chosen.length < MAX_SKILLS ? [...chosen, name] : chosen);
  }

  function applyJds() {
    const jds = jdDraft
      .split(/\n-{3,}\n/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 50)
      .slice(0, 5);
    if (!jds.length) {
      toast("Paste at least one full job description (50+ characters).", "error");
      return;
    }
    setSelected(null);
    onTargetJds(jds);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLocalError(null);
    if (!chosen.length) return setLocalError("Pick at least one skill.");
    if (targetRole.trim().length < 2) return setLocalError("Tell me the role you're aiming for.");
    create.mutate(
      { targetRole: targetRole.trim(), skills: chosen, hoursPerWeek: Number(hours) || 6 },
      { onSuccess: () => toast("Your roadmap is ready.") },
    );
  }

  return (
    <Card>
      <CardTitle>Your skill gaps</CardTitle>
      <CardDescription>
        {gaps.data?.analysesCount
          ? `From ${gaps.data.analysesCount} ${gaps.data.analysesCount === 1 ? "analysis" : "analyses"}${hasTargetJds ? " and your target jobs" : ""}. Recent gaps rank higher.`
          : "Run an analysis, or paste a few job descriptions for the role you want."}
      </CardDescription>

      <div className="mt-5">
        {gaps.isPending ? (
          <div className="space-y-2" aria-busy="true">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : gaps.isError ? (
          <p role="alert" className="text-sm text-danger">
            {errorMessage(gaps.error)}
          </p>
        ) : list.length ? (
          <fieldset>
            <legend className="mb-2 text-sm text-fg-muted">
              Choose up to {MAX_SKILLS} ({chosen.length} selected)
            </legend>
            <SkillGapList gaps={list} total={gaps.data?.analysesCount ?? 0} selected={chosen} onToggle={toggle} />
          </fieldset>
        ) : (
          <div className="flex items-start gap-3">
            <Divya mood="waving" size={48} />
            <p className="rounded-2xl rounded-tl-md bg-surface-2 px-3.5 py-2.5 text-sm text-fg">
              No gaps yet. Analyse your resume against a few jobs and I'll spot the skills that keep coming up.{" "}
              <Link to="/analyze" className="font-medium text-accent-text underline-offset-4 hover:underline">
                New analysis
              </Link>
            </p>
          </div>
        )}
      </div>

      <details className="mt-5 rounded-lg border border-border px-4 py-3">
        <summary className="cursor-pointer rounded text-sm font-medium text-accent-text">Add target job descriptions</summary>
        <label htmlFor="target-jds" className="mt-3 block text-sm text-fg-muted">
          Paste up to 5 job descriptions for the role you want. Separate them with a line of three dashes (---).
        </label>
        <textarea
          id="target-jds"
          value={jdDraft}
          onChange={(e) => setJdDraft(e.target.value)}
          rows={6}
          maxLength={60_000}
          className={cn(fieldClasses, "mt-2 min-h-32 resize-y border-border")}
          placeholder={"First job description…\n---\nSecond job description…"}
        />
        <Button variant="secondary" size="sm" className="mt-3" onClick={applyJds} loading={gaps.isFetching && hasTargetJds}>
          Update gaps
        </Button>
      </details>

      <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4 border-t border-border pt-5">
        <FormAlert message={create.isError && !Object.keys(serverErrors).length ? errorMessage(create.error) : null} />
        <Input
          label="Target role"
          placeholder="e.g. Full Stack Developer"
          value={targetRole}
          onChange={(e) => setTargetRole(e.target.value)}
          maxLength={120}
          error={serverErrors.targetRole}
        />
        <Input
          label="Hours per week"
          type="number"
          inputMode="numeric"
          min={1}
          max={40}
          value={hours}
          onChange={(e) => setHours(e.target.value)}
          hint="Be realistic: 5–8 hours a week works for most people."
          error={serverErrors.hoursPerWeek}
        />
        {localError && (
          <p role="alert" className="text-sm text-danger">
            {localError}
          </p>
        )}
        <Button type="submit" loading={create.isPending} leftIcon={<MapIcon className="h-4 w-4" aria-hidden />} className="w-full">
          {create.isPending ? "Planning…" : "Generate my plan"}
        </Button>
      </form>
    </Card>
  );
}

function RoadmapPlan({ roadmap }: { roadmap: RoadmapT }) {
  const update = useUpdateSkillStatus();
  const toast = useToast();
  const [checks, setChecks] = useState(() => loadTaskChecks(roadmap.id));
  const [improved, setImproved] = useState<Record<string, ImprovedAnalysis[]>>({});
  const [celebrate, setCelebrate] = useState<Record<string, number>>({});
  const [pendingSkill, setPendingSkill] = useState<string | null>(null);

  const learned = roadmap.skills.filter((s) => s.status === "learned").length;
  const weeks = roadmap.skills.reduce((n, s) => n + s.weekPlan.length, 0);

  function toggleTask(key: string) {
    setChecks((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      saveTaskChecks(roadmap.id, next);
      return next;
    });
  }

  function setStatus(name: string, status: SkillStatus) {
    setPendingSkill(name);
    update.mutate(
      { name, status },
      {
        onSuccess: ({ wouldImprove }) => {
          setImproved((m) => ({ ...m, [name]: wouldImprove }));
          if (status === "learned") {
            setCelebrate((c) => ({ ...c, [name]: (c[name] ?? 0) + 1 }));
            toast(
              wouldImprove.length
                ? `Nice work! ${name} would raise your match for ${wouldImprove.length} ${wouldImprove.length === 1 ? "job" : "jobs"}.`
                : `Nice work learning ${name}!`,
            );
          }
        },
        onError: (err) => toast(errorMessage(err) ?? "Couldn't update. Please try again.", "error"),
        onSettled: () => setPendingSkill(null),
      },
    );
  }

  return (
    <div className="space-y-4">
      <Card className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-semibold text-fg">{roadmap.targetRole}</h3>
            {roadmap.source === "mock" && <DemoDataBadge reason={roadmap.mockReason} />}
          </div>
          <p className="mt-1 text-sm text-fg-muted">
            {weeks} weeks · {roadmap.hoursPerWeek} h/week · {learned} of {roadmap.skills.length} skills learned · created {formatDate(roadmap.createdAt)}
          </p>
        </div>
        <Divya mood={learned === roadmap.skills.length && learned > 0 ? "happy" : "idle"} size={48} />
      </Card>

      {roadmap.skills.map((s) => (
        <RoadmapSkillCard
          key={s.name}
          skill={s}
          checks={checks}
          onToggleTask={toggleTask}
          onStatus={(status) => setStatus(s.name, status)}
          pending={update.isPending && pendingSkill === s.name}
          improved={s.status === "learned" ? (improved[s.name] ?? null) : null}
          celebrate={celebrate[s.name] ?? 0}
        />
      ))}

      <p className="text-center text-xs text-fg-muted">
        Every resource is free. Ticks are saved in this browser.{" "}
        <Link to="/analyze" className={buttonClasses({ variant: "ghost", size: "sm", className: "h-auto px-1 py-0 text-xs" })}>
          Re-run an analysis
        </Link>{" "}
        after updating your resume to see your new score.
      </p>
    </div>
  );
}
