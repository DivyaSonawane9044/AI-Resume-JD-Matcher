import { useId, useState } from "react";
import { Bookmark, Briefcase, FilePlus2, Sparkles, X } from "lucide-react";
import { Button } from "../../ui/Button";
import { Card, CardDescription, CardTitle } from "../../ui/Card";
import { Input, fieldClasses } from "../../ui/Input";
import { Skeleton } from "../../ui/Skeleton";
import { cn } from "../../../lib/cn";
import { MIN_JD } from "../../../lib/resume/tailor";
import type { ResumeListItem, SavedJob } from "../../../types/resume";

export type ManualJob = { jobTitle: string; company: string; jobDescription: string };


type Props = {
  /** A job from the job board (?jobId=). */
  linkedJob: { title: string; company: string; location?: string } | null;
  linkedJobState: "none" | "loading" | "ok" | "error";
  onClearLinkedJob: () => void;
  onPickSavedJob: (jobId: string) => void;
  manual: ManualJob;
  onManual: (m: ManualJob) => void;
  savedJobs: SavedJob[] | undefined;
  savedJobsLoading: boolean;
  /** Resume picker; hidden when the resume comes from the URL. */
  resumes: ResumeListItem[] | undefined;
  resumesLoading: boolean;
  resumeId: string;
  onResumeId: (id: string) => void;
  fixedResume: boolean;
  onCreateFromProfile: () => void;
  creating: boolean;
  submitting: boolean;
  onSubmit: () => void;
};

/** Step 1: which job, and which resume. */
export function JobStep(p: Props) {
  const id = useId();
  const [tab, setTab] = useState<"paste" | "saved">("paste");
  const hasJob = p.linkedJobState === "ok" || p.manual.jobDescription.trim().length >= MIN_JD;
  const noResumes = !p.fixedResume && !p.resumesLoading && (p.resumes?.length ?? 0) === 0;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <Card className="min-w-0">
        <CardTitle>The job</CardTitle>
        {p.linkedJobState === "ok" && p.linkedJob ? (
          <div className="mt-4 flex items-start gap-3 rounded-lg border border-brand/30 bg-surface-2/50 p-4">
            <Briefcase className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="font-medium text-fg">{p.linkedJob.title}</p>
              <p className="text-sm text-fg-muted">{[p.linkedJob.company, p.linkedJob.location].filter(Boolean).join(" · ")}</p>
            </div>
            <Button variant="ghost" size="icon" aria-label="Use a different job" onClick={p.onClearLinkedJob}>
              <X className="h-4 w-4" aria-hidden />
            </Button>
          </div>
        ) : p.linkedJobState === "loading" ? (
          <Skeleton className="mt-4 h-20" />
        ) : (
          <>
            {p.linkedJobState === "error" && (
              <p className="mt-3 rounded-lg bg-warning-soft px-3 py-2 text-sm text-warning" role="alert">
                We couldn't load that job. It may have expired; paste its description instead.
              </p>
            )}
            <CardDescription>Paste a job description, or pick one you saved.</CardDescription>
            <div className="mt-4 inline-flex rounded-lg bg-surface-2 p-1" role="group" aria-label="Job source">
              {(["paste", "saved"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={tab === t}
                  onClick={() => setTab(t)}
                  className={cn("rounded-md px-3 py-1.5 text-sm font-medium transition-colors", tab === t ? "bg-surface text-fg shadow-sm" : "text-fg-muted hover:text-fg")}
                >
                  {t === "paste" ? "Paste description" : "Saved jobs"}
                </button>
              ))}
            </div>
            {tab === "paste" ? (
              <div className="mt-4 space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input label="Job title" value={p.manual.jobTitle} maxLength={120} onChange={(e) => p.onManual({ ...p.manual, jobTitle: e.target.value })} placeholder="Frontend Engineer" />
                  <Input label="Company" value={p.manual.company} maxLength={120} onChange={(e) => p.onManual({ ...p.manual, company: e.target.value })} placeholder="Acme" />
                </div>
                <div>
                  <label htmlFor={`${id}-jd`} className="mb-1.5 block text-sm font-medium text-fg">
                    Job description
                  </label>
                  <textarea
                    id={`${id}-jd`}
                    rows={10}
                    maxLength={12000}
                    value={p.manual.jobDescription}
                    onChange={(e) => p.onManual({ ...p.manual, jobDescription: e.target.value })}
                    placeholder="Paste the full job description, including the requirements."
                    className={cn(fieldClasses, "resize-y border-border")}
                    aria-describedby={`${id}-jd-hint`}
                  />
                  <p id={`${id}-jd-hint`} className="mt-1 text-xs text-fg-subtle">
                    {p.manual.jobDescription.trim().length < MIN_JD ? `At least ${MIN_JD} characters.` : `${p.manual.jobDescription.trim().length.toLocaleString()} characters`}
                  </p>
                </div>
              </div>
            ) : p.savedJobsLoading ? (
              <Skeleton className="mt-4 h-32" />
            ) : p.savedJobs?.length ? (
              <ul className="mt-4 max-h-80 space-y-2 overflow-y-auto">
                {p.savedJobs.map((j) => (
                  <li key={j.id}>
                    <button
                      type="button"
                      disabled={!j.jobId}
                      onClick={() => j.jobId && p.onPickSavedJob(j.jobId)}
                      className="flex w-full items-center gap-3 rounded-lg border border-border px-3 py-2.5 text-left transition-colors hover:border-brand/40 hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <Bookmark className="h-4 w-4 shrink-0 text-fg-subtle" aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-fg">{j.title}</span>
                        <span className="block truncate text-xs text-fg-muted">{j.jobId ? j.company : `${j.company} · no listing linked, paste its description instead`}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 rounded-lg border border-dashed border-border-strong px-4 py-6 text-center text-sm text-fg-muted">
                No saved jobs yet. Save jobs from the job board, or paste a description.
              </p>
            )}
          </>
        )}
      </Card>

      <Card className="min-w-0">
        <CardTitle>Your resume</CardTitle>
        {p.fixedResume ? (
          <p className="mt-3 text-sm text-fg">{p.resumes?.find((r) => r.id === p.resumeId)?.title ?? "This resume"}</p>
        ) : p.resumesLoading ? (
          <Skeleton className="mt-4 h-10" />
        ) : noResumes ? (
          <div className="mt-3">
            <p className="text-sm text-fg-muted">You don't have a resume yet. Start one from your profile, then tailor it.</p>
            <Button className="mt-3" variant="secondary" loading={p.creating} leftIcon={<FilePlus2 className="h-4 w-4" aria-hidden />} onClick={p.onCreateFromProfile}>
              Create from profile
            </Button>
          </div>
        ) : (
          <div className="mt-3">
            <label htmlFor={`${id}-resume`} className="mb-1.5 block text-sm font-medium text-fg">
              Resume to tailor
            </label>
            <select id={`${id}-resume`} value={p.resumeId} onChange={(e) => p.onResumeId(e.target.value)} className={cn(fieldClasses, "border-border")}>
              {p.resumes?.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title} ({r.versionLabel})
                </option>
              ))}
            </select>
          </div>
        )}
        <CardDescription className="mt-4">
          You'll see every change before anything is saved. Tailoring creates a new version; your original stays as it is.
        </CardDescription>
        <Button className="mt-5 w-full" variant="brand" size="lg" disabled={!hasJob || !p.resumeId} loading={p.submitting} leftIcon={<Sparkles className="h-4 w-4" aria-hidden />} onClick={p.onSubmit}>
          Optimize my resume for this job
        </Button>
      </Card>
    </div>
  );
}
