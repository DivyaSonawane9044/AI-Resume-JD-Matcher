import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { Mic2 } from "lucide-react";
import { Button } from "../ui/Button";
import { Card, CardDescription, CardTitle } from "../ui/Card";
import { FormAlert } from "../ui/Alert";
import { Input, fieldClasses } from "../ui/Input";
import { TabPanel, Tabs } from "../ui/Tabs";
import { Skeleton } from "../ui/Skeleton";
import { useAnalyses } from "../../hooks/useAnalyses";
import { useCreateInterview } from "../../hooks/career/useInterviews";
import { useToast } from "../../hooks/useToast";
import { QUESTION_TYPE_LABELS } from "../../lib/career/interview";
import { errorMessage, fieldErrors } from "../../lib/errors";
import { cn } from "../../lib/cn";
import type { QuestionType } from "../../types/career/interview";

type SourceTab = "analysis" | "paste";
const JD_MIN = 50;
const JD_MAX = 20_000;
const TYPES = Object.keys(QUESTION_TYPE_LABELS) as QuestionType[];

/** Start a mock interview from one of the user's analyses, or from a pasted job description. */
export function StartInterviewForm() {
  const navigate = useNavigate();
  const toast = useToast();
  const analyses = useAnalyses();
  const create = useCreateInterview();
  const hasAnalyses = (analyses.data?.length ?? 0) > 0;

  const [tab, setTab] = useState<SourceTab | null>(null);
  const source: SourceTab = tab ?? (analyses.isSuccess && !hasAnalyses ? "paste" : "analysis");
  const [analysisId, setAnalysisId] = useState("");
  const [jd, setJd] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [count, setCount] = useState(6);
  const [mix, setMix] = useState<QuestionType[]>(TYPES);
  const [localError, setLocalError] = useState<string | null>(null);

  const selectedAnalysis = analysisId || analyses.data?.[0]?.id || "";
  const serverErrors = fieldErrors(create.error);

  function toggleType(t: QuestionType) {
    setMix((m) => (m.includes(t) ? (m.length > 1 ? m.filter((x) => x !== t) : m) : [...m, t]));
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLocalError(null);
    if (source === "paste" && jd.trim().length < JD_MIN) {
      setLocalError(`Paste the full job description (at least ${JD_MIN} characters).`);
      return;
    }
    if (source === "analysis" && !selectedAnalysis) {
      setLocalError("Choose an analysis first.");
      return;
    }
    const input =
      source === "analysis"
        ? { analysisId: selectedAnalysis, count, mix }
        : { jobDescription: jd.trim(), jobTitle: jobTitle.trim() || undefined, count, mix };
    create.mutate(input, {
      onSuccess: ({ session }) => {
        toast("Interview ready. Divya has your first question.");
        navigate(`/interview/${session.id}`);
      },
    });
  }

  const jdError = localError && source === "paste" ? localError : serverErrors.jobDescription;

  return (
    <Card>
      <CardTitle>Start a mock interview</CardTitle>
      <CardDescription>Divya predicts the questions this job is likely to ask, then coaches each answer.</CardDescription>

      <form onSubmit={onSubmit} noValidate className="mt-5">
        <FormAlert message={create.isError && !Object.keys(serverErrors).length ? errorMessage(create.error) : null} />
        <Tabs<SourceTab>
          tabs={[
            { id: "analysis", label: "From an analysis" },
            { id: "paste", label: "Paste a job" },
          ]}
          value={source}
          onChange={setTab}
          label="Interview source"
          idPrefix="interview-source"
          className="mb-5"
        />

        {source === "analysis" ? (
          <TabPanel idPrefix="interview-source" id="analysis">
            {analyses.isPending ? (
              <Skeleton className="h-11" />
            ) : hasAnalyses ? (
              <div>
                <label htmlFor="interview-analysis" className="mb-1.5 block text-sm font-medium text-fg">
                  Analysis
                </label>
                <select
                  id="interview-analysis"
                  value={selectedAnalysis}
                  onChange={(e) => setAnalysisId(e.target.value)}
                  className={cn(fieldClasses, "border-border")}
                >
                  {analyses.data!.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.jobTitle || "Untitled role"} · score {a.score}
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-sm text-fg-muted">Uses that job description, your resume and its missing keywords.</p>
              </div>
            ) : (
              <p className="text-sm text-fg-muted">No analyses yet. Paste a job description instead.</p>
            )}
          </TabPanel>
        ) : (
          <TabPanel idPrefix="interview-source" id="paste" className="space-y-4">
            <Input label="Job title (optional)" placeholder="e.g. Backend Engineer" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} maxLength={120} />
            <div>
              <label htmlFor="interview-jd" className="mb-1.5 block text-sm font-medium text-fg">
                Job description
              </label>
              <textarea
                id="interview-jd"
                value={jd}
                onChange={(e) => setJd(e.target.value)}
                rows={7}
                maxLength={JD_MAX}
                placeholder="Paste the job description here…"
                aria-invalid={jdError ? true : undefined}
                aria-describedby="interview-jd-help"
                className={cn(fieldClasses, "min-h-36 resize-y", jdError ? "border-danger" : "border-border")}
              />
              <p id="interview-jd-help" className={cn("mt-1.5 text-sm", jdError ? "text-danger" : "text-fg-muted")}>
                {jdError ?? `At least ${JD_MIN} characters.`}
              </p>
            </div>
          </TabPanel>
        )}

        <div className="mt-5 grid gap-5 sm:grid-cols-[140px_1fr]">
          <div>
            <label htmlFor="interview-count" className="mb-1.5 block text-sm font-medium text-fg">
              Questions
            </label>
            <select id="interview-count" value={count} onChange={(e) => setCount(Number(e.target.value))} className={cn(fieldClasses, "border-border")}>
              {[5, 6, 7, 8, 9, 10].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium text-fg">Question types</legend>
            <div className="flex flex-wrap gap-2">
              {TYPES.map((t) => {
                const on = mix.includes(t);
                return (
                  <label
                    key={t}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-brand/20",
                      on ? "border-transparent bg-accent-soft text-accent-text" : "border-border text-fg-muted hover:bg-surface-2",
                    )}
                  >
                    <input type="checkbox" className="sr-only" checked={on} onChange={() => toggleType(t)} />
                    {QUESTION_TYPE_LABELS[t]}
                  </label>
                );
              })}
            </div>
          </fieldset>
        </div>

        {localError && source === "analysis" && (
          <p role="alert" className="mt-4 text-sm text-danger">
            {localError}
          </p>
        )}

        <Button type="submit" size="lg" loading={create.isPending} leftIcon={<Mic2 className="h-4 w-4" aria-hidden />} className="mt-6 w-full sm:w-auto">
          {create.isPending ? "Preparing questions…" : "Start interview"}
        </Button>
      </form>
    </Card>
  );
}
