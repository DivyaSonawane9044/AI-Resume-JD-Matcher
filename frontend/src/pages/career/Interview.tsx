import { useState } from "react";
import { Link } from "react-router";
import { motion } from "framer-motion";
import { ChevronRight, Trash2 } from "lucide-react";
import { Container, PageHeader } from "../../components/layout/PageHeader";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardDescription, CardTitle } from "../../components/ui/Card";
import { Skeleton } from "../../components/ui/Skeleton";
import { DemoDataBadge } from "../../components/analysis/DemoDataBadge";
import { Divya } from "../../components/divya/Divya";
import { StartInterviewForm } from "../../components/career/StartInterviewForm";
import { useDeleteInterview, useInterviews } from "../../hooks/career/useInterviews";
import { useToast } from "../../hooks/useToast";
import { fadeUp, staggerContainer } from "../../lib/motion";
import { formatDate, scoreBand } from "../../lib/score";
import type { InterviewSummary } from "../../types/career/interview";

function SessionRow({ s }: { s: InterviewSummary }) {
  const del = useDeleteInterview();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const done = s.status === "completed";
  const band = scoreBand(s.readiness);

  return (
    <div className="flex items-center gap-3 rounded-card border border-border bg-surface p-4 shadow-card">
      <Link to={`/interview/${s.id}`} className="group flex min-w-0 flex-1 items-center gap-3 rounded">
        <span
          className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-full bg-surface-2 text-sm font-semibold tabular-nums text-fg"
          aria-hidden
        >
          {s.readiness}
        </span>
        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-2">
            <span className="truncate font-medium text-fg group-hover:underline">{s.jobTitle || "Mock interview"}</span>
            <Badge tone={done ? band.tone : "accent"}>{done ? "Completed" : "In progress"}</Badge>
            {s.source === "mock" && <DemoDataBadge reason={s.mockReason} />}
          </span>
          <span className="mt-0.5 block text-sm text-fg-muted">
            {s.answeredCount} of {s.questionCount} answered · readiness {s.readiness}/100 · {formatDate(s.createdAt)}
          </span>
        </span>
        <ChevronRight className="ml-auto hidden h-4 w-4 shrink-0 text-fg-subtle sm:block" aria-hidden />
      </Link>
      {confirming ? (
        <div className="flex shrink-0 gap-1">
          <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            size="sm"
            loading={del.isPending}
            onClick={() =>
              del.mutate(s.id, {
                onSuccess: () => toast("Interview deleted"),
                onError: () => toast("Couldn't delete. Please try again.", "error"),
              })
            }
          >
            Delete
          </Button>
        </div>
      ) : (
        <Button variant="ghost" size="icon" onClick={() => setConfirming(true)} aria-label={`Delete interview for ${s.jobTitle || "this job"}`}>
          <Trash2 className="h-4 w-4" aria-hidden />
        </Button>
      )}
    </div>
  );
}

export default function Interview() {
  const sessions = useInterviews();

  return (
    <Container>
      <PageHeader
        title="Mock interview"
        description="Practise with Divya on questions predicted from the job description and your resume. Type or speak your answers and get coaching after each one."
      />
      <motion.div variants={staggerContainer(0.06)} initial="initial" animate="animate" className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <motion.div variants={fadeUp}>
          <StartInterviewForm />
        </motion.div>

        <motion.section variants={fadeUp} aria-labelledby="past-interviews">
          <h2 id="past-interviews" className="mb-4 text-lg font-semibold text-fg">
            Your interviews
          </h2>
          {sessions.isPending ? (
            <div className="space-y-3" aria-busy="true">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-20" />
              ))}
            </div>
          ) : sessions.isError ? (
            <p role="alert" className="text-sm text-danger">
              Couldn't load your interviews. Refresh to try again.
            </p>
          ) : sessions.data.length ? (
            <ul className="space-y-3">
              {sessions.data.map((s) => (
                <li key={s.id}>
                  <SessionRow s={s} />
                </li>
              ))}
            </ul>
          ) : (
            <Card className="flex items-start gap-4">
              <Divya mood="waving" size={56} />
              <div>
                <CardTitle>No interviews yet</CardTitle>
                <CardDescription>
                  Pick an analysis and I'll ask you the questions that job is most likely to bring up. Five questions take about ten minutes.
                </CardDescription>
              </div>
            </Card>
          )}
        </motion.section>
      </motion.div>
    </Container>
  );
}
