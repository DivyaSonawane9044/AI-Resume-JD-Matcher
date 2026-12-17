import { Link } from "react-router";
import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, ExternalLink, FilePen, Printer } from "lucide-react";
import { Button } from "../../ui/Button";
import { Badge } from "../../ui/Badge";
import { Card } from "../../ui/Card";
import { buttonClasses } from "../../ui/buttonStyles";
import { CountUp } from "../../dashboard/CountUp";
import { Celebration } from "../../career/Celebration";
import { popIn } from "../../../lib/motion";
import { cn } from "../../../lib/cn";
import type { TailorApplyResult } from "../../../types/resume";

function ScoreRow({ label, before, after, suffix = "", testId }: { label: string; before: number; after: number; suffix?: string; testId: string }) {
  const delta = after - before;
  return (
    <div className="flex items-center justify-between gap-4 py-3" data-testid={testId}>
      <span className="text-sm text-fg-muted">{label}</span>
      <span className="flex items-center gap-2.5 tabular-nums">
        <CountUp value={before} suffix={suffix} className="text-lg font-medium text-fg-subtle" />
        <ArrowRight className="h-4 w-4 text-fg-subtle" aria-hidden />
        <CountUp value={after} suffix={suffix} className="text-2xl font-semibold text-fg" />
        <span className={cn("min-w-[3.25rem] rounded-full px-2 py-0.5 text-center text-xs font-semibold", delta > 0 ? "bg-success-soft text-success" : delta < 0 ? "bg-danger-soft text-danger" : "bg-surface-2 text-fg-muted")}>
          {delta > 0 ? "+" : ""}
          {delta}
        </span>
      </span>
    </div>
  );
}

/** Step 4: the new version and how the scores moved. */
export function TailorResult({ result, onPrint }: { result: TailorApplyResult; onPrint: () => void }) {
  const { resume, before, after, scores } = result;
  return (
    <div className="mx-auto max-w-2xl">
      <motion.div variants={popIn} initial="initial" animate="animate" className="relative mx-auto mb-5 grid h-14 w-14 place-items-center rounded-full bg-success-soft text-success">
        <CheckCircle2 className="h-7 w-7" aria-hidden />
        <Celebration burstKey={1} />
      </motion.div>
      <h2 className="text-center text-xl font-semibold tracking-tight text-fg" role="status">
        Tailored version saved
      </h2>
      <p className="mt-1 text-center text-sm text-fg-muted">
        {resume.title} <Badge className="ml-1 align-middle">{resume.versionLabel}</Badge>
      </p>
      <p className="mt-1 text-center text-xs text-fg-subtle">Your original resume is unchanged.</p>

      <Card className="mt-6 divide-y divide-border py-2">
        <ScoreRow label="Match score" before={before.score} after={after.score} testId="score-match" />
        <ScoreRow label="Keyword coverage" before={scores.before.keywordCoverage} after={scores.after.keywordCoverage} suffix="%" testId="score-keywords" />
        <ScoreRow label="ATS checks" before={scores.before.ats} after={scores.after.ats} testId="score-ats" />
      </Card>

      <div className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm">
        <Link to={`/analysis/${before.analysisId}`} className="inline-flex items-center gap-1 text-fg-muted hover:text-fg">
          Original's analysis <ExternalLink className="h-3.5 w-3.5" aria-hidden />
        </Link>
        <Link to={`/analysis/${after.analysisId}`} className="inline-flex items-center gap-1 font-medium text-brand hover:underline">
          Tailored version's analysis <ExternalLink className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </div>

      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Link to={`/resumes/${resume.id}`} state={{ created: "tailored" }} className={buttonClasses({ variant: "brand" })}>
          <FilePen className="h-4 w-4" aria-hidden /> Open in builder
        </Link>
        <Button variant="secondary" leftIcon={<Printer className="h-4 w-4" aria-hidden />} onClick={onPrint}>
          Download PDF
        </Button>
      </div>
    </div>
  );
}
