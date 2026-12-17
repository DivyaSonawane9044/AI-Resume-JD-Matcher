import { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Flame, PartyPopper, Sparkles } from "lucide-react";
import { Container, PageHeader } from "../../components/layout/PageHeader";
import { Card, CardDescription, CardTitle } from "../../components/ui/Card";
import { Skeleton } from "../../components/ui/Skeleton";
import { Divya } from "../../components/divya/Divya";
import { Celebration } from "../../components/career/Celebration";
import { BadgeCard } from "../../components/career/BadgeCard";
import { useMilestones } from "../../hooks/career/useMilestones";
import { loadSeenBadges, newlyEarned, saveSeenBadges, sortEarned, sortLocked } from "../../lib/career/milestones";
import { fadeUp, staggerContainer } from "../../lib/motion";
import type { Badge, MilestonesReport } from "../../types/career/milestones";

export default function Milestones() {
  const { data, isPending, isError } = useMilestones();

  return (
    <Container>
      <PageHeader
        title="Milestones"
        description="Badges you've earned from real activity in the app: analyses, applications, practice and learning. Nothing here is estimated."
      />
      {isPending ? (
        <div className="space-y-4" aria-busy="true">
          <div className="grid gap-4 md:grid-cols-3">
            <Skeleton className="h-36" />
            <Skeleton className="h-36" />
            <Skeleton className="h-36" />
          </div>
          <Skeleton className="h-64" />
        </div>
      ) : isError || !data ? (
        <p role="alert" className="text-sm text-danger">
          Couldn't load your milestones. Refresh to try again.
        </p>
      ) : (
        <MilestonesView report={data} />
      )}
    </Container>
  );
}

function MilestonesView({ report }: { report: MilestonesReport }) {
  // What was new on arrival stays highlighted for this visit; the stored "seen" list is updated right away.
  const [fresh] = useState(() => newlyEarned(report.badges, loadSeenBadges()));
  useEffect(() => {
    saveSeenBadges(report.badges.filter((b) => b.earned).map((b) => b.id));
  }, [report.badges]);

  const earned = useMemo(() => sortEarned(report.badges.filter((b) => b.earned)), [report.badges]);
  const locked = useMemo(() => sortLocked(report.badges.filter((b) => !b.earned)), [report.badges]);
  const freshIds = new Set(fresh.map((b) => b.id));

  return (
    <motion.div variants={staggerContainer(0.06)} initial="initial" animate="animate" className="space-y-8">
      <motion.div variants={fadeUp} className="grid gap-4 md:grid-cols-3">
        <LevelCard report={report} />
        <StreakCard streak={report.streak} />
        <DivyaCard report={report} fresh={fresh} />
      </motion.div>

      {fresh.length > 0 && (
        <motion.div variants={fadeUp}>
          <NewBadgesBanner fresh={fresh} />
        </motion.div>
      )}

      <motion.section variants={fadeUp} aria-labelledby="earned-heading">
        <h2 id="earned-heading" className="text-lg font-semibold tracking-tight text-fg">
          Earned ({earned.length})
        </h2>
        {earned.length ? (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {earned.map((b) => (
              <BadgeCard key={b.id} badge={b} isNew={freshIds.has(b.id)} />
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-fg-muted">No badges yet. Run your first resume analysis to earn one.</p>
        )}
      </motion.section>

      <motion.section variants={fadeUp} aria-labelledby="locked-heading">
        <h2 id="locked-heading" className="text-lg font-semibold tracking-tight text-fg">
          Still to earn ({locked.length})
        </h2>
        {locked.length ? (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {locked.map((b) => (
              <BadgeCard key={b.id} badge={b} />
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-fg-muted">You've earned every badge. Impressive.</p>
        )}
      </motion.section>
    </motion.div>
  );
}

function LevelCard({ report }: { report: MilestonesReport }) {
  const { xp, level, levelXp, nextLevelXp } = report.xp;
  const pct = Math.round((levelXp / nextLevelXp) * 100);
  return (
    <Card className="p-5">
      <CardTitle>Level {level}</CardTitle>
      <CardDescription>
        {xp} XP from {report.earnedCount} of {report.total} badges. Bronze 10, silver 25, gold 50.
      </CardDescription>
      <div
        role="progressbar"
        aria-label={`Progress to level ${level + 1}`}
        aria-valuemin={0}
        aria-valuemax={nextLevelXp}
        aria-valuenow={levelXp}
        aria-valuetext={`${levelXp} of ${nextLevelXp} XP`}
        className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-surface-2"
      >
        <div className="h-full rounded-full bg-accent transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 text-xs tabular-nums text-fg-muted">
        {levelXp} / {nextLevelXp} XP to level {level + 1}
      </p>
    </Card>
  );
}

function StreakCard({ streak }: { streak: MilestonesReport["streak"] }) {
  const reduce = useReducedMotion();
  const alive = streak.current > 0;
  return (
    <Card className="flex items-center gap-4 p-5">
      <motion.span
        className={alive ? "flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-warning-soft text-warning" : "flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-surface-2 text-fg-subtle"}
        animate={alive && !reduce ? { scale: [1, 1.08, 1] } : undefined}
        transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 1.2 }}
        aria-hidden
      >
        <Flame className="h-7 w-7" />
      </motion.span>
      <div className="min-w-0">
        <p className="text-2xl font-semibold tabular-nums text-fg">
          {streak.current} {streak.current === 1 ? "day" : "days"}
        </p>
        <p className="text-sm text-fg-muted">
          {alive
            ? streak.activeToday
              ? "Active today. Keep it going tomorrow."
              : "Do one thing today to keep your streak."
            : "No streak right now. Any activity today starts one."}
        </p>
        <p className="mt-1 text-xs text-fg-subtle">Longest: {streak.longest} {streak.longest === 1 ? "day" : "days"} · days count in UTC</p>
      </div>
    </Card>
  );
}

function DivyaCard({ report, fresh }: { report: MilestonesReport; fresh: Badge[] }) {
  const next = sortLocked(report.badges.filter((b) => !b.earned && b.available))[0];
  const line = fresh.length
    ? `You earned ${fresh.length === 1 ? `"${fresh[0]!.title}"` : `${fresh.length} new badges`}. I'm so proud of you!`
    : report.earnedCount
      ? `${report.earnedCount} badges and counting.${next ? ` Next up: "${next.title}".` : ""}`
      : `Let's get your first badge.${next ? ` Try "${next.title}".` : ""}`;
  return (
    <Card className="flex items-center gap-4 p-5">
      <Divya mood={fresh.length ? "happy" : "encouraging"} size={72} decorative />
      <p className="min-w-0 text-sm text-fg">
        <span className="font-medium">Divya:</span> {line}
      </p>
    </Card>
  );
}

function NewBadgesBanner({ fresh }: { fresh: Badge[] }) {
  const [burst] = useState(() => Date.now());
  return (
    <div role="status" className="relative flex items-start gap-3 overflow-visible rounded-card border border-border bg-accent-soft p-4 text-accent-text">
      <Celebration burstKey={burst} />
      <PartyPopper className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
      <div className="min-w-0">
        <p className="font-semibold">New since your last visit</p>
        <p className="mt-0.5 text-sm">
          {fresh.slice(0, 4).map((b) => b.title).join(", ")}
          {fresh.length > 4 ? ` and ${fresh.length - 4} more` : ""}
        </p>
      </div>
      <Sparkles className="ml-auto mt-0.5 hidden h-4 w-4 shrink-0 sm:block" aria-hidden />
    </div>
  );
}
