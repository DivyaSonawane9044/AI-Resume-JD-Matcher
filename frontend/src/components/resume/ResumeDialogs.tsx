import { useId, useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { AlertTriangle, CheckCircle2, RotateCw, ScanText, XCircle, type LucideIcon } from "lucide-react";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Input, fieldClasses } from "../ui/Input";
import { FormAlert } from "../ui/Alert";
import { Skeleton } from "../ui/Skeleton";
import { Modal } from "./Modal";
import { cn } from "../../lib/cn";
import { errorMessage } from "../../lib/errors";
import { ApiError } from "../../lib/api";
import { useAnalyzeResume, useResumeAts } from "../../hooks/useResumes";
import type { AtsStatus } from "../../types/api";

const STATUS: Record<AtsStatus, { icon: LucideIcon; label: string; text: string; soft: string; order: number }> = {
  fail: { icon: XCircle, label: "Fail", text: "text-danger", soft: "bg-danger-soft", order: 0 },
  warn: { icon: AlertTriangle, label: "Warning", text: "text-warning", soft: "bg-warning-soft", order: 1 },
  pass: { icon: CheckCircle2, label: "Pass", text: "text-success", soft: "bg-success-soft", order: 2 },
};

/** ATS checklist for this resume, run on the same plain text the DOCX/PDF export contains. */
export function AtsDialog({ resumeId, atsSafeTemplate, onClose }: { resumeId: string; atsSafeTemplate: boolean; onClose: () => void }) {
  const { data, isPending, error, refetch, isRefetching } = useResumeAts(resumeId, true);
  const report = data?.report;
  return (
    <Modal title="ATS check" description="Deterministic checks on your resume's text, the way an applicant tracking system reads it." onClose={onClose} wide>
      {isPending ? (
        <div aria-busy="true" aria-label="Running ATS check" className="space-y-3">
          <Skeleton className="h-16" />
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      ) : error || !report ? (
        <div role="alert" className="rounded-lg bg-danger-soft p-4 text-sm text-danger">
          <p>{errorMessage(error) ?? "Couldn't run the ATS check."}</p>
          <Button className="mt-3" size="sm" variant="secondary" loading={isRefetching} leftIcon={<RotateCw className="h-4 w-4" aria-hidden />} onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 rounded-card border border-border bg-surface-2 p-4">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent-text">
              <ScanText className="h-5 w-5" aria-hidden />
            </span>
            <div className="flex-1">
              <p className="font-semibold text-fg">
                {report.summary.pass} of {report.summary.total} checks passed
              </p>
              <p className="text-sm text-fg-muted">{data.words} words</p>
            </div>
            <Badge tone={report.summary.fail ? "danger" : report.summary.warn ? "warning" : "success"} className="text-sm tabular-nums">
              ATS readiness {report.summary.score}%
            </Badge>
          </div>
          {!atsSafeTemplate && (
            <p className="flex gap-2 rounded-lg bg-warning-soft px-3 py-2 text-sm text-warning">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              This template uses two columns. The text checks pass on your content, but some ATS read side-by-side columns out of order in a PDF. Use the DOCX or an ATS-safe template for online applications.
            </p>
          )}
          <ul className="space-y-2" aria-label="ATS checks">
            {[...report.checks]
              .sort((a, b) => STATUS[a.status].order - STATUS[b.status].order)
              .map((c) => {
                const st = STATUS[c.status];
                return (
                  <li key={c.id} className="flex gap-3 rounded-lg border border-border p-3">
                    <span className={cn("inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full", st.soft, st.text)}>
                      <st.icon className="h-4 w-4" aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <p className="font-medium text-fg">
                        {c.label}
                        <span className="sr-only">: {st.label}.</span>
                      </p>
                      <p className="text-sm text-fg-muted">{c.reason}</p>
                      {c.status !== "pass" && (
                        <p className="mt-1 text-sm text-fg">
                          <span className="font-medium">How to fix: </span>
                          {c.fix}
                        </p>
                      )}
                      {c.details && c.details.length > 0 && (
                        <ul className="mt-2 space-y-0.5 rounded-md bg-surface-2 px-2.5 py-1.5">
                          {c.details.map((d) => (
                            <li key={d} className="break-words font-mono text-xs text-fg-muted">
                              {d}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </li>
                );
              })}
          </ul>
        </div>
      )}
    </Modal>
  );
}

/** Paste a job description → a normal analysis (saved to history) → its result page. */
export function AnalyzeDialog({ resumeId, defaultJobTitle, beforeSubmit, onClose }: { resumeId: string; defaultJobTitle: string; beforeSubmit: () => Promise<void>; onClose: () => void }) {
  const analyze = useAnalyzeResume(resumeId);
  const navigate = useNavigate();
  const jdId = useId();
  const [jobTitle, setJobTitle] = useState(defaultJobTitle);
  const [jd, setJd] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const tooShort = jd.trim().length < 80;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLocalError(null);
    if (tooShort) return setLocalError("Paste the full job description (at least 80 characters).");
    try {
      await beforeSubmit();
    } catch {
      return setLocalError("Your latest changes couldn't be saved, so the analysis would use an older version. Retry saving first.");
    }
    analyze.mutate({ jobDescription: jd.trim(), jobTitle: jobTitle.trim() || undefined }, { onSuccess: ({ analysis }) => navigate(`/analysis/${analysis.id}`) });
  }

  const apiError = analyze.error instanceof ApiError && analyze.error.code === "VALIDATION_ERROR" ? "Please check the job description." : errorMessage(analyze.error);

  return (
    <Modal title="Analyze against a job" description="Scores this resume against the job description. The result is saved to your analysis history." onClose={onClose} wide>
      <form onSubmit={(e) => void onSubmit(e)} noValidate>
        <FormAlert message={localError ?? apiError} />
        <Input label="Job title (optional)" value={jobTitle} maxLength={120} onChange={(e) => setJobTitle(e.target.value)} className="mb-4" />
        <label htmlFor={jdId} className="mb-1.5 block text-sm font-medium text-fg">
          Job description
        </label>
        <textarea
          id={jdId}
          rows={10}
          value={jd}
          maxLength={12000}
          onChange={(e) => setJd(e.target.value)}
          placeholder="Paste the full job description here…"
          className={cn(fieldClasses, "resize-y border-border")}
          aria-describedby={`${jdId}-hint`}
        />
        <p id={`${jdId}-hint`} className="mt-1.5 text-xs text-fg-muted">
          {jd.trim().length}/12000 characters{tooShort ? " · at least 80 needed" : ""}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="brand" loading={analyze.isPending} disabled={tooShort}>
            Analyze
          </Button>
        </div>
      </form>
    </Modal>
  );
}
