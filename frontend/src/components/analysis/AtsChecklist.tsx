import { motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, RotateCw, ScanText, XCircle, type LucideIcon } from "lucide-react";
import type { AtsCheck, AtsReport, AtsStatus } from "../../types/api";
import { useAtsReport } from "../../hooks/useAnalyses";
import { cn } from "../../lib/cn";
import { durations, ease } from "../../lib/motion";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { Skeleton } from "../ui/Skeleton";

const STATUS: Record<AtsStatus, { icon: LucideIcon; label: string; plural: string; text: string; soft: string; order: number }> = {
  fail: { icon: XCircle, label: "Fail", plural: "Failed", text: "text-danger", soft: "bg-danger-soft", order: 0 },
  warn: { icon: AlertTriangle, label: "Warning", plural: "Warnings", text: "text-warning", soft: "bg-warning-soft", order: 1 },
  pass: { icon: CheckCircle2, label: "Pass", plural: "Passed", text: "text-success", soft: "bg-success-soft", order: 2 },
};

/** ATS format checklist. Problems first, each item sliding in one after another. */
export function AtsChecklist({ analysisId }: { analysisId: string }) {
  const { data: report, isPending, error, refetch, isRefetching } = useAtsReport(analysisId);

  if (isPending) return <AtsSkeleton />;
  if (error || !report)
    return (
      <Card className="flex flex-col items-center py-10 text-center">
        <XCircle className="h-8 w-8 text-danger" aria-hidden />
        <p className="mt-3 font-medium text-fg">Couldn't run the ATS check</p>
        <p className="mt-1 text-sm text-fg-muted">{error?.message ?? "Please try again."}</p>
        <Button className="mt-5" variant="secondary" size="sm" loading={isRefetching} onClick={() => void refetch()} leftIcon={<RotateCw className="h-4 w-4" aria-hidden />}>
          Try again
        </Button>
      </Card>
    );

  const checks = [...report.checks].sort((a, b) => STATUS[a.status].order - STATUS[b.status].order);

  return (
    <div className="space-y-6">
      <Summary summary={report.summary} />
      <motion.ul
        className="space-y-3"
        aria-label="ATS checks"
        initial="initial"
        animate="animate"
        variants={{ animate: { transition: { staggerChildren: 0.12, delayChildren: 0.15 } } }}
      >
        {checks.map((c) => (
          <CheckItem key={c.id} check={c} />
        ))}
      </motion.ul>
      <p className="text-xs text-fg-subtle">
        These checks read the text we extracted from your file, the same way an ATS does. They don't use AI, so they're instant and never change for the same resume.
      </p>
    </div>
  );
}

function Summary({ summary }: { summary: AtsReport["summary"] }) {
  const tone = summary.fail ? "danger" : summary.warn ? "warning" : "success";
  const headline = summary.fail
    ? `${summary.fail} issue${summary.fail === 1 ? "" : "s"} could stop an ATS reading your resume`
    : summary.warn
      ? "Readable by an ATS, with a few things to tidy up"
      : "Your resume is ATS-friendly";

  return (
    <Card className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-4">
        <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-text">
          <ScanText className="h-6 w-6" aria-hidden />
        </span>
        <div>
          <p className="font-semibold text-fg">{headline}</p>
          <p className="mt-0.5 text-sm text-fg-muted">
            {summary.pass} of {summary.total} checks passed · ATS readiness{" "}
            <Badge tone={tone} className="ml-1 align-middle tabular-nums">
              {summary.score}%
            </Badge>
          </p>
        </div>
      </div>
      <dl className="flex gap-2" aria-label="Check results">
        {(["pass", "warn", "fail"] as const).map((s) => {
          const { icon: Icon, plural, text, soft } = STATUS[s];
          return (
            <div key={s} className={cn("flex min-w-20 flex-col items-center rounded-xl px-3 py-2", soft)}>
              <dt className={cn("flex items-center gap-1 text-xs font-medium", text)}>
                <Icon className="h-3.5 w-3.5" aria-hidden />
                {plural}
              </dt>
              <dd className={cn("text-xl font-semibold tabular-nums", text)}>{summary[s]}</dd>
            </div>
          );
        })}
      </dl>
    </Card>
  );
}

function CheckItem({ check }: { check: AtsCheck }) {
  const { icon: Icon, label, text, soft } = STATUS[check.status];
  return (
    <motion.li
      variants={{
        initial: { opacity: 0, x: -12 },
        animate: { opacity: 1, x: 0, transition: { duration: durations.slow, ease } },
      }}
      className="rounded-card border border-border bg-surface p-4 shadow-card sm:p-5"
    >
      <div className="flex gap-3">
        <motion.span
          className={cn("inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full", soft, text)}
          variants={{ initial: { scale: 0.4 }, animate: { scale: 1, transition: { type: "spring", stiffness: 500, damping: 22, delay: 0.1 } } }}
        >
          <Icon className="h-4.5 w-4.5" aria-hidden />
        </motion.span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-medium text-fg">{check.label}</h3>
            <span className="sr-only">: {label}.</span>
            <Badge>{check.category}</Badge>
          </div>
          <p className="mt-1 text-sm text-fg-muted">{check.reason}</p>
          {check.status !== "pass" && (
            <p className="mt-2 text-sm text-fg">
              <span className="font-medium">How to fix: </span>
              {check.fix}
            </p>
          )}
          {check.details && check.details.length > 0 && (
            <ul className="mt-3 space-y-1 rounded-lg bg-surface-2 px-3 py-2">
              {check.details.map((d) => (
                <li key={d} className="break-words font-mono text-xs text-fg-muted">
                  {d}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </motion.li>
  );
}

function AtsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Running ATS check" className="space-y-6">
      <Skeleton className="h-24" />
      <div className="space-y-3">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-20" />
        ))}
      </div>
    </div>
  );
}
