import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import { motion } from "framer-motion";
import { AlertTriangle, BookmarkPlus, CircleCheck, FileText, Mail, MessagesSquare, PackageCheck, Sparkles, Target } from "lucide-react";
import { Container, PageHeader } from "../../components/layout/PageHeader";
import { Card, CardDescription, CardTitle } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Input, fieldClasses } from "../../components/ui/Input";
import { Badge } from "../../components/ui/Badge";
import { FormAlert } from "../../components/ui/Alert";
import { Skeleton } from "../../components/ui/Skeleton";
import { TabPanel, Tabs } from "../../components/ui/Tabs";
import { DemoDataBadge } from "../../components/analysis/DemoDataBadge";
import { AnalysisPicker } from "../../components/career/AnalysisPicker";
import { CopyBlock, CopyButton } from "../../components/career/CopyBlock";
import { FreshnessBadge } from "../../components/career/FreshnessBadge";
import { TextArea } from "../../components/career/TextArea";
import { ThinkingCard } from "../../components/career/ThinkingCard";
import { useApplications } from "../../hooks/career/useApplications";
import { useApplicationKit } from "../../hooks/career/useCareerInsights";
import { useJob } from "../../hooks/useJobs";
import { letterToText } from "../../lib/career/letter";
import { errorMessage, fieldErrors } from "../../lib/errors";
import { fadeUp } from "../../lib/motion";
import { cn } from "../../lib/cn";
import type { ApplicationKit as Kit, OutreachReview } from "../../types/career/kit";
import type { LetterReviewNote } from "../../types/career/writing";

type JobSource = "listing" | "tracker" | "paste";
type ResumeSource = "analysis" | "paste";
type ResultTab = "fit" | "letter" | "messages" | "interview";

const RESUME_MIN = 200;
const JD_MIN = 80;
const NOTE_MAX = 300;

const QUESTION_TYPE_LABEL = { technical: "Technical", behavioural: "Behavioural", hr: "HR", role: "Role" } as const;

export default function ApplicationKit() {
  const [params] = useSearchParams();
  const deepJobId = params.get("jobId");
  const validDeepJobId = deepJobId && /^[a-f0-9]{24}$/i.test(deepJobId) ? deepJobId : null;
  const kit = useApplicationKit();

  const [jobSource, setJobSource] = useState<JobSource>(validDeepJobId ? "listing" : "tracker");
  const [trackerJobId, setTrackerJobId] = useState("");
  const [jobFilter, setJobFilter] = useState("");
  const [jd, setJd] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [resumeSource, setResumeSource] = useState<ResumeSource>("analysis");
  const [analysisId, setAnalysisId] = useState("");
  const [resumeText, setResumeText] = useState("");
  const [saveToTracker, setSaveToTracker] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [tab, setTab] = useState<ResultTab>("fit");

  const serverErrors = fieldErrors(kit.error);
  const err = (k: string) => errors[k] || serverErrors[k] || undefined;

  const jobTabs = [
    ...(validDeepJobId ? [{ id: "listing" as const, label: "Selected job" }] : []),
    { id: "tracker" as const, label: "From your saved jobs" },
    { id: "paste" as const, label: "Paste a job" },
  ];

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (jobSource === "tracker" && !trackerJobId) next.jobId = "Pick one of your saved jobs, or paste a job description.";
    if (jobSource === "paste" && jd.trim().length < JD_MIN) next.jobDescription = `Paste the full job description (at least ${JD_MIN} characters).`;
    if (resumeSource === "analysis" && !analysisId) next.analysisId = "Pick one of your analyses, or switch to “Paste resume”.";
    if (resumeSource === "paste" && resumeText.trim().length < RESUME_MIN) next.resumeText = `Paste your full resume (at least ${RESUME_MIN} characters).`;
    setErrors(next);
    if (Object.keys(next).length) return;

    const jobId = jobSource === "listing" ? validDeepJobId! : jobSource === "tracker" ? trackerJobId : undefined;
    kit.mutate(
      {
        ...(jobId ? { jobId } : { jobDescription: jd.trim(), company: company.trim(), role: role.trim() }),
        ...(resumeSource === "analysis" ? { analysisId } : { resumeText: resumeText.trim() }),
        ...(jobSource === "listing" && saveToTracker ? { saveToTracker: true } : {}),
      },
      { onSuccess: () => setTab("fit") },
    );
  }

  return (
    <Container>
      <PageHeader
        title="Application kit"
        description="Everything for one application in a single step: how well you fit, a cover letter, a LinkedIn note and email to the hiring team, and likely interview questions. It only uses facts from your resume."
      />
      <FormAlert message={kit.isError && !Object.keys(serverErrors).length ? errorMessage(kit.error) : null} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <form onSubmit={onSubmit} noValidate className="min-w-0 space-y-6">
          <Card>
            <CardTitle>1. The job</CardTitle>
            <CardDescription>Pick a job you've saved, or paste a job description.</CardDescription>
            <Tabs
              className="relative mt-4"
              idPrefix="kit-job"
              label="Job source"
              value={jobSource}
              onChange={(v) => {
                setJobSource(v);
                setErrors({});
              }}
              tabs={jobTabs}
            />
            <TabPanel idPrefix="kit-job" id={jobSource} className="pt-4">
              {jobSource === "listing" && validDeepJobId ? (
                <SelectedJob id={validDeepJobId} saveToTracker={saveToTracker} onSaveChange={setSaveToTracker} />
              ) : jobSource === "tracker" ? (
                <SavedJobPicker value={trackerJobId} onChange={setTrackerJobId} filter={jobFilter} onFilter={setJobFilter} error={err("jobId")} />
              ) : (
                <div className="space-y-4">
                  <TextArea id="kit-jd" label="Job description" value={jd} onChange={setJd} rows={6} max={12_000} error={err("jobDescription")} help={`At least ${JD_MIN} characters.`} />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input label="Company (optional)" value={company} onChange={(e) => setCompany(e.target.value)} maxLength={120} placeholder="e.g. Nimbus Analytics" />
                    <Input label="Role (optional)" value={role} onChange={(e) => setRole(e.target.value)} maxLength={120} placeholder="e.g. Frontend Engineer" />
                  </div>
                </div>
              )}
            </TabPanel>
          </Card>

          <Card>
            <CardTitle>2. Your resume</CardTitle>
            <Tabs
              className="relative mt-4"
              idPrefix="kit-resume"
              label="Resume source"
              value={resumeSource}
              onChange={(v) => {
                setResumeSource(v);
                setErrors({});
              }}
              tabs={[
                { id: "analysis", label: "From an analysis" },
                { id: "paste", label: "Paste resume" },
              ]}
            />
            <TabPanel idPrefix="kit-resume" id={resumeSource} className="pt-4">
              {resumeSource === "analysis" ? (
                <AnalysisPicker id="kit-analysis" value={analysisId} onChange={setAnalysisId} error={err("analysisId")} />
              ) : (
                <TextArea id="kit-resume-text" label="Resume text" value={resumeText} onChange={setResumeText} rows={8} max={20_000} error={err("resumeText")} help={`At least ${RESUME_MIN} characters.`} />
              )}
            </TabPanel>
          </Card>

          <Button type="submit" size="lg" loading={kit.isPending} leftIcon={<Sparkles className="h-4 w-4" aria-hidden />} className="w-full">
            {kit.data ? "Generate a new kit" : "Generate my kit"}
          </Button>
        </form>

        <section aria-labelledby="kit-result-title" className="min-w-0">
          <h2 id="kit-result-title" className="sr-only">
            Your application kit
          </h2>
          {kit.isPending ? (
            <ThinkingCard
              title="Putting your kit together"
              steps={["Checking your fit…", "Writing your cover letter…", "Drafting your messages…", "Picking likely interview questions…"]}
              lines={9}
            />
          ) : kit.data ? (
            <KitResult kit={kit.data} tab={tab} onTab={setTab} />
          ) : (
            <Card className="flex flex-col items-center px-6 py-14 text-center">
              <PackageCheck className="h-8 w-8 text-brand" aria-hidden />
              <p className="mt-4 text-lg font-semibold text-fg">Your kit will appear here</p>
              <p className="mt-2 max-w-sm text-sm text-fg-muted">
                Each part is generated from your resume and the job, and anything that mentions numbers or skills your resume doesn't show is flagged for you to check.
              </p>
            </Card>
          )}
        </section>
      </div>
    </Container>
  );
}

/* ─── Job pickers ─────────────────────────────────────────────────────────── */

function SelectedJob({ id, saveToTracker, onSaveChange }: { id: string; saveToTracker: boolean; onSaveChange: (v: boolean) => void }) {
  const { data, isPending, isError } = useJob(id);
  return (
    <div className="space-y-4">
      {isPending ? (
        <Skeleton className="h-14 w-full" />
      ) : isError || !data ? (
        <p className="rounded-lg bg-warning-soft px-3.5 py-3 text-sm text-warning">Couldn't load this job. It may have been removed. Pick a saved job or paste the description instead.</p>
      ) : (
        <div className="rounded-lg border border-border bg-surface-2 px-3.5 py-3">
          <Link to={`/jobs/${id}`} className="font-medium text-fg underline-offset-4 hover:underline">
            {data.job.title}
          </Link>
          <p className="text-sm text-fg-muted">{[data.job.company.name, data.job.location].filter(Boolean).join(" · ")}</p>
        </div>
      )}
      <label className="flex items-start gap-2.5 text-sm text-fg">
        <input type="checkbox" checked={saveToTracker} onChange={(e) => onSaveChange(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--accent)]" />
        <span>
          Save this job to my application tracker
          <span className="block text-fg-muted">If it's already there, nothing is duplicated.</span>
        </span>
      </label>
    </div>
  );
}

function SavedJobPicker({ value, onChange, filter, onFilter, error }: { value: string; onChange: (v: string) => void; filter: string; onFilter: (v: string) => void; error?: string }) {
  const { data, isPending, isError, refetch } = useApplications();
  const jobs = useMemo(() => (data ?? []).filter((a) => a.jobId), [data]);
  const shown = useMemo(() => {
    const f = filter.trim().toLowerCase();
    return f ? jobs.filter((a) => `${a.title} ${a.company}`.toLowerCase().includes(f) || a.jobId === value) : jobs;
  }, [jobs, filter, value]);

  if (isPending) return <Skeleton className="h-24 w-full" />;
  if (isError) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg bg-danger-soft px-3.5 py-3 text-sm text-danger">
        Couldn't load your saved jobs.
        <Button size="sm" variant="secondary" onClick={() => void refetch()}>
          Try again
        </Button>
      </div>
    );
  }
  if (!jobs.length) {
    return (
      <p className="rounded-lg border border-dashed border-border-strong px-3.5 py-4 text-sm text-fg-muted">
        You haven't saved any jobs from search yet.{" "}
        <Link to="/jobs" className="font-medium text-accent-text underline-offset-4 hover:underline">
          Explore jobs
        </Link>{" "}
        or paste a job description instead.
      </p>
    );
  }
  return (
    <div className="space-y-3">
      {jobs.length > 6 && <Input label="Search saved jobs" value={filter} onChange={(e) => onFilter(e.target.value)} placeholder="Title or company" />}
      <div>
        <label htmlFor="kit-saved-job" className="mb-1.5 block text-sm font-medium text-fg">
          Saved job
        </label>
        <select
          id="kit-saved-job"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby="kit-saved-job-help"
          className={cn(fieldClasses, "h-11", error ? "border-danger" : "border-border")}
        >
          <option value="">Choose a job…</option>
          {shown.map((a) => (
            <option key={a.id} value={a.jobId!}>
              {a.title} · {a.company}
            </option>
          ))}
        </select>
        <p id="kit-saved-job-help" className={cn("mt-1.5 text-sm", error ? "text-danger" : "text-fg-muted")}>
          {error ?? "Jobs you saved from the Jobs page. The full description is used."}
        </p>
      </div>
    </div>
  );
}

/* ─── Result ──────────────────────────────────────────────────────────────── */

function KitResult({ kit, tab, onTab }: { kit: Kit; tab: ResultTab; onTab: (t: ResultTab) => void }) {
  const flagged = kit.coverLetter.result.needsReview.length + kit.outreach.result.needsReview.length;
  return (
    <motion.div variants={fadeUp} initial="initial" animate="animate" className="space-y-6">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-accent-text">Application kit</p>
            <p className="mt-1 break-words text-lg font-semibold text-fg">{kit.job.title || "This role"}</p>
            {kit.job.company && <p className="text-sm text-fg-muted">{kit.job.company}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {kit.freshness && <FreshnessBadge freshness={kit.freshness} />}
            {kit.jobId && (
              <Link to={`/jobs/${kit.jobId}`} className="text-sm font-medium text-accent-text underline-offset-4 hover:underline">
                View job
              </Link>
            )}
          </div>
        </div>
        {kit.tracker && (
          <p className="mt-3 flex items-center gap-1.5 text-sm text-success">
            <BookmarkPlus className="h-4 w-4" aria-hidden />
            {kit.tracker.created ? "Saved to your " : "Already in your "}
            <Link to="/tracker" className="font-medium underline underline-offset-4">
              application tracker
            </Link>
          </p>
        )}
        {flagged > 0 && (
          <p className="mt-3 flex items-center gap-1.5 text-sm text-warning">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
            {flagged} {flagged === 1 ? "sentence needs" : "sentences need"} checking before you send anything.
          </p>
        )}
      </Card>

      <Card className="p-0 sm:p-0">
        <div className="relative px-4 pt-3 sm:px-6">
          <Tabs
            idPrefix="kit-result"
            label="Kit sections"
            value={tab}
            onChange={onTab}
            tabs={[
              { id: "fit", label: "Fit", icon: <Target className="h-4 w-4" aria-hidden /> },
              { id: "letter", label: "Cover letter", icon: <FileText className="h-4 w-4" aria-hidden /> },
              { id: "messages", label: "Messages", icon: <Mail className="h-4 w-4" aria-hidden /> },
              { id: "interview", label: "Interview prep", icon: <MessagesSquare className="h-4 w-4" aria-hidden /> },
            ]}
          />
        </div>
        <TabPanel idPrefix="kit-result" id={tab} className="p-4 sm:p-6">
          {tab === "fit" ? <FitPanel kit={kit} /> : tab === "letter" ? <LetterPanel kit={kit} /> : tab === "messages" ? <MessagesPanel kit={kit} /> : <InterviewPanel kit={kit} />}
        </TabPanel>
      </Card>
    </motion.div>
  );
}

function PartHeader({ title, part, children }: { title: string; part: { source: "gemini" | "mock"; mockReason: Kit["coverLetter"]["mockReason"] }; children?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-base font-semibold text-fg">{title}</h3>
        {part.source === "mock" && <DemoDataBadge reason={part.mockReason} />}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

const linkCls = "text-sm font-medium text-accent-text underline-offset-4 hover:underline";

function FitPanel({ kit }: { kit: Kit }) {
  const { fit } = kit;
  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-base font-semibold text-fg">Keyword fit</h3>
        <p className="mt-1 text-sm text-fg-muted">{fit.note}</p>
      </div>
      {fit.required > 0 && (
        <div>
          <div className="flex items-baseline justify-between text-sm">
            <span className="text-fg-muted">Skills from the job your resume mentions</span>
            <span className="font-semibold tabular-nums text-fg">{fit.coverage}%</span>
          </div>
          <div className="mt-2 h-2 rounded-full bg-surface-2" role="img" aria-label={`${fit.coverage}% of the job's skills appear in your resume`}>
            <motion.div className="h-full rounded-full bg-chart-1" initial={{ width: 0 }} animate={{ width: `${fit.coverage}%` }} transition={{ duration: 0.35 }} />
          </div>
        </div>
      )}
      <KeywordList title="In your resume" items={fit.matched} tone="success" empty="None of the job's named skills appear in your resume yet." />
      <KeywordList title="Missing from your resume" items={fit.missing} tone="warning" empty="Your resume mentions every skill we recognised in the job." />
      <p className="text-sm text-fg-muted">
        Only add a missing skill to your resume if you really have it. For a full score and section feedback,{" "}
        <Link to="/analyze" className={linkCls}>
          run an ATS check
        </Link>
        .
      </p>
    </div>
  );
}

function KeywordList({ title, items, tone, empty }: { title: string; items: string[]; tone: "success" | "warning"; empty: string }) {
  return (
    <div>
      <h4 className="text-sm font-medium text-fg">{title}</h4>
      {items.length ? (
        <ul className="mt-2 flex flex-wrap gap-2">
          {items.map((k) => (
            <li key={k}>
              <Badge tone={tone}>
                {tone === "success" ? <CircleCheck className="h-3.5 w-3.5" aria-hidden /> : <AlertTriangle className="h-3.5 w-3.5" aria-hidden />}
                {k}
              </Badge>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-sm text-fg-muted">{empty}</p>
      )}
    </div>
  );
}

function LetterPanel({ kit }: { kit: Kit }) {
  const { letter, needsReview } = kit.coverLetter.result;
  return (
    <div>
      <PartHeader title="Cover letter" part={kit.coverLetter}>
        <CopyButton text={letterToText(letter)} label="Copy letter" srLabel="Copy the whole cover letter" toastMessage="Letter copied to clipboard" />
      </PartHeader>
      <div className="space-y-3 rounded-lg border border-border p-4 text-fg">
        <p>{letter.greeting}</p>
        {letter.paragraphs.map((p, i) => (
          <div key={i}>
            <p className="break-words">{p}</p>
            <ReviewNotes notes={needsReview.filter((n: LetterReviewNote) => n.paragraph === i)} />
          </div>
        ))}
        <p className="whitespace-pre-line">{`${letter.closing}\n${letter.signature}`}</p>
      </div>
      <p className="mt-4 text-sm text-fg-muted">
        Want a different tone or length, or to edit and download it as a PDF?{" "}
        <Link to="/cover-letter" className={linkCls}>
          Open the cover letter tool
        </Link>
        .
      </p>
    </div>
  );
}

function MessagesPanel({ kit }: { kit: Kit }) {
  const { connectionNote, coldEmail, needsReview } = kit.outreach.result;
  const notesFor = (part: OutreachReview["part"]) => needsReview.filter((n) => n.part === part);
  return (
    <div>
      <PartHeader title="Messages to the hiring team" part={kit.outreach} />
      <div className="space-y-4">
        <div>
          <CopyBlock
            title="LinkedIn connection note"
            text={connectionNote}
            footer={
              <span className={connectionNote.length > NOTE_MAX ? "text-danger" : undefined}>
                {connectionNote.length}/{NOTE_MAX} characters (LinkedIn's limit)
              </span>
            }
          />
          <ReviewNotes notes={notesFor("connectionNote")} />
        </div>
        <CopyBlock title="Email subject" text={coldEmail.subject} srLabel="Copy email subject" />
        <div>
          <CopyBlock title="Email to the hiring team" text={coldEmail.body} srLabel="Copy email body" />
          <ReviewNotes notes={notesFor("coldEmail")} />
        </div>
        <p className="text-sm text-fg-muted">Replace [Name] with the person's name. Keep it short and personal; a message doesn't change how your application is assessed.</p>
      </div>
    </div>
  );
}

function InterviewPanel({ kit }: { kit: Kit }) {
  const { questions } = kit.interview.result;
  const all = questions.map((q, i) => `${i + 1}. ${q.text}`).join("\n");
  return (
    <div>
      <PartHeader title={`${questions.length} likely interview questions`} part={kit.interview}>
        <CopyButton text={all} label="Copy all" srLabel="Copy all interview questions" toastMessage="Questions copied" />
      </PartHeader>
      <ol className="space-y-3">
        {questions.map((q, i) => (
          <li key={i} className="rounded-lg border border-border p-4">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 text-sm font-semibold tabular-nums text-fg-muted" aria-hidden>
                {i + 1}.
              </span>
              <div className="min-w-0 flex-1">
                <Badge tone="neutral">{QUESTION_TYPE_LABEL[q.type]}</Badge>
                <p className="mt-2 break-words font-medium text-fg">{q.text}</p>
                <p className="mt-1 text-sm text-fg-muted">{q.whyAsked}</p>
                {q.idealPoints.length > 0 && (
                  <details className="mt-2 text-sm">
                    <summary className="cursor-pointer font-medium text-accent-text">What a strong answer covers</summary>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-fg">
                      {q.idealPoints.map((p) => (
                        <li key={p}>{p}</li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-sm text-fg-muted">
        Practise answering out loud and get feedback in a{" "}
        <Link to="/interview" className={linkCls}>
          mock interview
        </Link>
        .
      </p>
    </div>
  );
}

function ReviewNotes({ notes }: { notes: { sentence: string; notes: string[] }[] }) {
  if (!notes.length) return null;
  return (
    <div className="mt-2 flex gap-2 rounded-lg bg-warning-soft px-3 py-2.5 text-sm text-warning">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div className="min-w-0 space-y-1.5">
        <p className="font-medium">Check before sending</p>
        {notes.map((n) => (
          <div key={n.sentence}>
            <p className="break-words italic">“{n.sentence}”</p>
            {n.notes.map((t) => (
              <p key={t}>{t}</p>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
