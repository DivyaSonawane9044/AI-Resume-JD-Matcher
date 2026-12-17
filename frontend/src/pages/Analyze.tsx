import { useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router";
import { Download, Sparkles } from "lucide-react";
import { Container, PageHeader } from "../components/layout/PageHeader";
import { Card, CardDescription, CardTitle } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Input, fieldClasses } from "../components/ui/Input";
import { FormAlert } from "../components/ui/Alert";
import { FileDropzone } from "../components/analysis/FileDropzone";
import { AnalyzingState } from "../components/analysis/AnalyzingState";
import { useCreateAnalysis } from "../hooks/useAnalyses";
import { validateResumeFile } from "../lib/files";
import { errorMessage, fieldErrors } from "../lib/errors";
import { SAMPLE_JD } from "../lib/samples";
import { cn } from "../lib/cn";
import { Divya } from "../components/divya/Divya";

const JD_MIN = 80;
const JD_MAX = 12_000;

export default function Analyze() {
  const navigate = useNavigate();
  // Explore Jobs can open this page with a job's description prefilled: navigate("/analyze", { state: { jobDescription, jobTitle } }).
  const prefill = (useLocation().state ?? null) as { jobDescription?: unknown; jobTitle?: unknown } | null;
  const create = useCreateAnalysis();
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [jd, setJd] = useState(() => (typeof prefill?.jobDescription === "string" ? prefill.jobDescription.slice(0, JD_MAX) : ""));
  const [jdError, setJdError] = useState<string | null>(null);
  const [jobTitle, setJobTitle] = useState(() => (typeof prefill?.jobTitle === "string" ? prefill.jobTitle.slice(0, 120) : ""));
  const serverFieldErrors = fieldErrors(create.error);

  function pickFile(f: File | null) {
    setFile(f);
    setFileError(f ? validateResumeFile(f) : null);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const fErr = file ? validateResumeFile(file) : "Please choose your resume.";
    const jErr = jd.trim().length < JD_MIN ? `Paste the full job description (at least ${JD_MIN} characters).` : null;
    setFileError(fErr);
    setJdError(jErr);
    if (fErr || jErr || !file) return;

    create.mutate(
      { resume: file, jobDescription: jd.trim(), jobTitle: jobTitle.trim() || undefined },
      { onSuccess: ({ analysis }) => navigate(`/analysis/${analysis.id}`) },
    );
  }

  if (create.isPending) {
    return (
      <Container>
        <PageHeader title="New analysis" description="This usually takes 5–15 seconds." />
        <AnalyzingState illustration={<Divya mood="thinking" size={88} />} />
      </Container>
    );
  }

  const jdLen = jd.trim().length;

  return (
    <Container>
      <PageHeader
        title="New analysis"
        description="Upload your resume and paste the job description. You'll get a match score, keyword gaps and rewritten bullet points."
      />
      <FormAlert message={create.isError && !Object.keys(serverFieldErrors).length ? errorMessage(create.error) : null} />

      <form onSubmit={onSubmit} noValidate className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardTitle>1. Your resume</CardTitle>
          <CardDescription>We only read the text. The file itself is never stored.</CardDescription>
          <div className="mt-5">
            <FileDropzone file={file} onChange={pickFile} error={fileError} />
          </div>
          <a
            href="/sample-resume.pdf"
            download
            className="mt-4 inline-flex items-center gap-1.5 rounded text-sm font-medium text-accent-text underline-offset-4 hover:underline"
          >
            <Download className="h-4 w-4" aria-hidden /> No resume handy? Download a sample
          </a>
        </Card>

        <Card>
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle>2. Job description</CardTitle>
              <CardDescription>Paste the full posting: responsibilities and requirements.</CardDescription>
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={() => { setJd(SAMPLE_JD); setJdError(null); }}>
              Use sample
            </Button>
          </div>
          <div className="mt-5 space-y-4">
            <Input
              label="Job title (optional)"
              placeholder="e.g. Frontend Engineer"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              maxLength={120}
            />
            <div>
              <label htmlFor="jd" className="mb-1.5 block text-sm font-medium text-fg">
                Job description
              </label>
              <textarea
                id="jd"
                value={jd}
                onChange={(e) => {
                  setJd(e.target.value);
                  if (jdError && e.target.value.trim().length >= JD_MIN) setJdError(null);
                }}
                rows={10}
                maxLength={JD_MAX}
                placeholder="Paste the job description here…"
                aria-invalid={jdError || serverFieldErrors.jobDescription ? true : undefined}
                aria-describedby="jd-help"
                className={cn(fieldClasses, "min-h-48 resize-y", jdError ? "border-danger" : "border-border")}
              />
              <div id="jd-help" className="mt-1.5 flex justify-between gap-4 text-sm">
                <span className={jdError || serverFieldErrors.jobDescription ? "text-danger" : "text-fg-muted"}>
                  {jdError ?? serverFieldErrors.jobDescription ?? `At least ${JD_MIN} characters.`}
                </span>
                <span className="shrink-0 tabular-nums text-fg-muted">
                  {jdLen.toLocaleString()} / {JD_MAX.toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        </Card>

        <div className="flex justify-end lg:col-span-2">
          <Button type="submit" size="lg" leftIcon={<Sparkles className="h-4 w-4" aria-hidden />} className="w-full sm:w-auto">
            Analyse match
          </Button>
        </div>
      </form>
    </Container>
  );
}
