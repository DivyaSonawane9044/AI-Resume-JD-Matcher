import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { motion } from "framer-motion";
import { ArrowLeft, Calendar, FileText, LayoutDashboard, Plus, ScanText, Trash2 } from "lucide-react";
import { Container } from "../components/layout/PageHeader";
import { Card, CardTitle } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { buttonClasses } from "../components/ui/buttonStyles";
import { EmptyState } from "../components/ui/EmptyState";
import { Skeleton } from "../components/ui/Skeleton";
import { ScoreRing } from "../components/analysis/ScoreRing";
import { KeywordChips } from "../components/analysis/KeywordChips";
import { SectionFeedbackCard } from "../components/analysis/SectionFeedbackCard";
import { BulletRewriteCard } from "../components/analysis/BulletRewriteCard";
import { DemoDataBadge } from "../components/analysis/DemoDataBadge";
import { AtsChecklist } from "../components/analysis/AtsChecklist";
import { TabPanel, Tabs, type TabItem } from "../components/ui/Tabs";
import { useAnalysis, useAtsReport, useDeleteAnalysis } from "../hooks/useAnalyses";
import { useToast } from "../hooks/useToast";
import { ApiError } from "../lib/api";
import { fadeUp, staggerContainer } from "../lib/motion";
import { formatDate } from "../lib/score";
import { Divya } from "../components/divya/Divya";
import { moodForScore } from "../lib/divya";

const TAB_IDS = ["overview", "ats"] as const;
type TabId = (typeof TAB_IDS)[number];

export default function Result() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const tab: TabId = TAB_IDS.includes(params.get("tab") as TabId) ? (params.get("tab") as TabId) : "overview";
  const { data: analysis, isPending, error } = useAnalysis(id);
  // Cheap and deterministic, so it loads alongside the analysis to put an issue count on the tab.
  const { data: ats } = useAtsReport(id, !!analysis);
  const del = useDeleteAnalysis();
  const navigate = useNavigate();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);

  if (isPending) return <ResultSkeleton />;
  if (error || !analysis) {
    const notFound = error instanceof ApiError && error.status === 404;
    return (
      <Container>
        <EmptyState
          title={notFound ? "Analysis not found" : "Couldn't load this analysis"}
          description={notFound ? "It may have been deleted." : "Please check your connection and try again."}
          action={
            <Link to="/history" className={buttonClasses({ variant: "secondary" })}>
              Back to history
            </Link>
          }
        />
      </Container>
    );
  }

  const r = analysis.result;
  const atsIssues = ats ? ats.summary.fail + ats.summary.warn : 0;
  const tabs: TabItem<TabId>[] = [
    { id: "overview", label: "Overview", icon: <LayoutDashboard className="h-4 w-4" aria-hidden /> },
    {
      id: "ats",
      label: "ATS check",
      icon: <ScanText className="h-4 w-4" aria-hidden />,
      badge: atsIssues > 0 && (
        <span className={`rounded-full px-1.5 text-xs font-semibold tabular-nums ${ats!.summary.fail ? "bg-danger-soft text-danger" : "bg-warning-soft text-warning"}`}>
          {atsIssues}
          <span className="sr-only"> issues</span>
        </span>
      ),
    },
  ];
  const setTab = (t: TabId) =>
    setParams((p) => {
      if (t === "overview") p.delete("tab");
      else p.set("tab", t);
      return p;
    }, { replace: true, preventScrollReset: true });
  const sections = Object.entries(r.sections) as [keyof typeof r.sections, (typeof r.sections)["skills"]][];

  return (
    <Container>
      <Link to="/history" className="mb-6 inline-flex items-center gap-1.5 rounded text-sm font-medium text-fg-muted hover:text-fg">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All analyses
      </Link>

      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-fg sm:text-3xl">{analysis.jobTitle}</h1>
            {analysis.source === "mock" && <DemoDataBadge reason={analysis.mockReason} />}
          </div>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-fg-muted">
            {analysis.company && <span>{analysis.company}</span>}
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-4 w-4" aria-hidden /> {formatDate(analysis.createdAt)}
            </span>
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <FileText className="h-4 w-4 shrink-0" aria-hidden /> <span className="truncate">{analysis.resumeFileName}</span>
            </span>
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          {confirming ? (
            <>
              <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                loading={del.isPending}
                onClick={() =>
                  del.mutate(analysis.id, {
                    onSuccess: () => {
                      toast("Analysis deleted");
                      navigate("/history");
                    },
                    onError: () => toast("Couldn't delete. Please try again.", "error"),
                  })
                }
              >
                Delete
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" size="sm" onClick={() => setConfirming(true)} leftIcon={<Trash2 className="h-4 w-4" aria-hidden />}>
                Delete
              </Button>
              <Link to="/analyze" className={buttonClasses({ size: "sm" })}>
                <Plus className="h-4 w-4" aria-hidden /> New analysis
              </Link>
            </>
          )}
        </div>
      </div>

      <Tabs tabs={tabs} value={tab} onChange={setTab} label="Analysis views" idPrefix="result" className="mb-6" />

      {tab === "ats" && (
        <TabPanel idPrefix="result" id="ats">
          <AtsChecklist analysisId={analysis.id} />
        </TabPanel>
      )}

      {tab === "overview" && (
        <TabPanel idPrefix="result" id="overview">
          <motion.div variants={staggerContainer(0.07)} initial="initial" animate="animate" className="space-y-6">
            <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
              <motion.div variants={fadeUp}>
                <Card className="flex h-full flex-col items-center text-center">
                  <ScoreRing score={analysis.score} />
                  <div className="mt-5 flex items-start gap-3 text-left">
                    <Divya mood={moodForScore(analysis.score)} size={44} />
                    <p className="rounded-2xl rounded-tl-md bg-surface-2 px-3.5 py-2.5 text-sm text-fg">{r.summary}</p>
                  </div>
                  <dl className="mt-5 grid w-full grid-cols-2 gap-3 border-t border-border pt-4 text-left text-sm">
                    <div>
                      <dt className="text-fg-muted">AI assessment</dt>
                      <dd className="font-semibold tabular-nums text-fg">{r.scoreBreakdown.ai}</dd>
                    </div>
                    <div>
                      <dt className="text-fg-muted">Keyword coverage</dt>
                      <dd className="font-semibold tabular-nums text-fg">{r.scoreBreakdown.keywordCoverage}%</dd>
                    </div>
                  </dl>
                </Card>
              </motion.div>

              <motion.div variants={fadeUp}>
                <Card className="h-full">
                  <CardTitle>
                    Matched keywords <span className="font-normal text-fg-muted">({r.matchedKeywords.length})</span>
                  </CardTitle>
                  <div className="mt-4">
                    <KeywordChips keywords={r.matchedKeywords} tone="matched" emptyText="No keywords from the job description were found in your resume." />
                  </div>
                  <CardTitle className="mt-8">
                    Missing keywords <span className="font-normal text-fg-muted">({r.missingKeywords.length})</span>
                  </CardTitle>
                  <p className="mt-1 text-sm text-fg-muted">Add the ones you've genuinely used, in context.</p>
                  <div className="mt-4">
                    <KeywordChips keywords={r.missingKeywords} tone="missing" emptyText="Nothing important is missing. Nice work!" />
                  </div>
                </Card>
              </motion.div>
            </div>

            <motion.section variants={fadeUp} aria-labelledby="sections-heading">
              <h2 id="sections-heading" className="mb-4 text-lg font-semibold text-fg">Section feedback</h2>
              <div className="grid gap-6 md:grid-cols-3">
                {sections.map(([key, data]) => (
                  <SectionFeedbackCard key={key} section={key} data={data} />
                ))}
              </div>
            </motion.section>

            <motion.section variants={fadeUp} aria-labelledby="bullets-heading">
              <h2 id="bullets-heading" className="text-lg font-semibold text-fg">Rewritten bullet points</h2>
              <p className="mb-4 mt-1 text-sm text-fg-muted">Replace placeholders like [X%] with your real numbers before using them.</p>
              {r.bulletRewrites.length ? (
                <div className="grid gap-4 md:grid-cols-2">
                  {r.bulletRewrites.map((b) => (
                    <BulletRewriteCard key={b.original} bullet={b} />
                  ))}
                </div>
              ) : (
                <p className="text-sm text-fg-muted">We couldn't find bullet points to rewrite. Try formatting your experience as a bulleted list.</p>
              )}
            </motion.section>
          </motion.div>
        </TabPanel>
      )}
    </Container>
  );
}

function ResultSkeleton() {
  return (
    <Container>
      <div aria-busy="true" aria-label="Loading analysis">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="mt-6 h-9 w-72 max-w-full" />
        <Skeleton className="mt-3 h-4 w-56" />
        <div className="mt-8 grid gap-6 lg:grid-cols-[320px_1fr]">
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
        </div>
        <div className="mt-6 grid gap-6 md:grid-cols-3">
          <Skeleton className="h-56" />
          <Skeleton className="h-56" />
          <Skeleton className="h-56" />
        </div>
      </div>
    </Container>
  );
}
