import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Check, RotateCcw } from "lucide-react";
import { Button } from "../components/ui/Button";
import { buttonClasses } from "../components/ui/buttonStyles";
import { DemoDataBadge } from "../components/analysis/DemoDataBadge";
import { PrintPortal } from "../components/resume/ResumePreview";
import { JobStep, type ManualJob } from "../components/resume/tailor/JobStep";
import { SkillMatch } from "../components/resume/tailor/SkillMatch";
import { ChangeList } from "../components/resume/tailor/ChangeList";
import { TailorResult } from "../components/resume/tailor/TailorResult";
import { useCreateResume, useResumes, useSavedJobs, useTailorApply, useTailorPreview } from "../hooks/useResumes";
import { useJob } from "../hooks/useJobs";
import { useProfile } from "../hooks/useProfile";
import { useToast } from "../hooks/useToast";
import { errorMessage } from "../lib/errors";
import { buildApplyPayload } from "../lib/resume/tailor";
import { fadeUp } from "../lib/motion";
import { cn } from "../lib/cn";
import type { TailorApplyResult, TailorJobInput, TailorPreview } from "../types/resume";

type Step = 1 | 2 | 3 | 4;
const STEPS: { n: Step; label: string }[] = [
  { n: 1, label: "Job" },
  { n: 2, label: "Match" },
  { n: 3, label: "Changes" },
  { n: 4, label: "Done" },
];

function Stepper({ step, maxStep, onStep }: { step: Step; maxStep: Step; onStep: (s: Step) => void }) {
  return (
    <ol className="mb-6 flex items-center gap-2 sm:gap-3" aria-label="Progress">
      {STEPS.map((s, i) => {
        const done = s.n < step;
        const clickable = s.n !== step && s.n <= maxStep && maxStep < 4;
        return (
          <li key={s.n} className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <button
              type="button"
              disabled={!clickable}
              onClick={() => onStep(s.n)}
              aria-current={s.n === step ? "step" : undefined}
              className={cn("flex min-w-0 items-center gap-2 rounded-md text-sm font-medium", clickable ? "cursor-pointer hover:text-fg" : "cursor-default", s.n === step ? "text-fg" : "text-fg-muted")}
            >
              <span
                className={cn(
                  "grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-semibold transition-colors",
                  done ? "bg-brand text-white" : s.n === step ? "bg-brand/15 text-brand ring-2 ring-brand" : "bg-surface-2 text-fg-subtle",
                )}
              >
                {done ? <Check className="h-3.5 w-3.5" aria-hidden /> : s.n}
              </span>
              <span className="hidden truncate sm:inline">{s.label}</span>
            </button>
            {i < STEPS.length - 1 && <span className={cn("h-px flex-1", done ? "bg-brand" : "bg-border")} aria-hidden />}
          </li>
        );
      })}
    </ol>
  );
}

/** /resumes/tailor and /resumes/:id/tailor?jobId=: tailor a resume to one job, review every change, save it as a new version. */
export default function TailorResume() {
  const { id: routeId } = useParams();
  const [params, setParams] = useSearchParams();
  const jobId = params.get("jobId") ?? "";
  const toast = useToast();

  const resumes = useResumes();
  const [pickedResume, setPickedResume] = useState("");
  const resumeId = routeId ?? (pickedResume || resumes.data?.[0]?.id || "");
  const job = useJob(jobId || undefined);
  const savedJobs = useSavedJobs();
  const { data: profileData } = useProfile();
  const createResume = useCreateResume();

  const [manual, setManual] = useState<ManualJob>({ jobTitle: "", company: "", jobDescription: "" });
  const [step, setStep] = useState<Step>(1);
  const [maxStep, setMaxStep] = useState<Step>(1);
  const [jobInput, setJobInput] = useState<TailorJobInput | null>(null);
  const [preview, setPreview] = useState<TailorPreview | null>(null);
  const [accepted, setAccepted] = useState<Set<string>>(new Set());
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [result, setResult] = useState<TailorApplyResult | null>(null);

  const tailor = useTailorPreview(resumeId);
  const apply = useTailorApply(resumeId);

  const go = (s: Step) => {
    setStep(s);
    setMaxStep((m) => (s > m ? s : m));
  };
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [step]);

  const linkedJobState = !jobId ? "none" : job.isPending ? "loading" : job.isError ? "error" : "ok";
  const linkedJob = job.data ? { title: job.data.job.title, company: job.data.job.company.name, location: job.data.job.location } : null;

  async function runPreview() {
    const input: TailorJobInput =
      linkedJobState === "ok" ? { jobId } : { jobDescription: manual.jobDescription.trim(), jobTitle: manual.jobTitle.trim(), company: manual.company.trim() };
    try {
      const p = await tailor.mutateAsync(input);
      setJobInput(input);
      setPreview(p);
      setAccepted(new Set(p.changes.filter((c) => !c.needsReview).map((c) => c.id)));
      setEdits({});
      setMaxStep(2);
      go(2);
    } catch (err) {
      toast(errorMessage(err) ?? "Couldn't tailor this resume. Try again.", "error");
    }
  }

  async function runApply() {
    if (!preview || !jobInput) return;
    try {
      const r = await apply.mutateAsync(buildApplyPayload(jobInput, preview.changes, accepted, edits));
      setResult(r);
      go(4);
    } catch (err) {
      toast(errorMessage(err) ?? "Couldn't save the tailored version. Try again.", "error");
    }
  }

  async function createFromProfile() {
    try {
      const { resume } = await createResume.mutateAsync({ mode: "profile" });
      setPickedResume(resume.id);
      toast("Resume created from your profile");
    } catch (err) {
      toast(errorMessage(err) ?? "Couldn't create a resume.", "error");
    }
  }

  function printPdf() {
    if (!result) return;
    const previous = document.title;
    document.title = result.resume.title || "Resume";
    const restore = () => {
      document.title = previous;
      window.removeEventListener("afterprint", restore);
    };
    window.addEventListener("afterprint", restore);
    window.print();
    window.setTimeout(restore, 1000);
  }

  function restart() {
    setPreview(null);
    setResult(null);
    setJobInput(null);
    setMaxStep(1);
    setStep(1);
  }

  const acceptedCount = preview ? preview.changes.filter((c) => accepted.has(c.id)).length : 0;
  const jobLabel = preview ? [preview.job.title, preview.job.company].filter(Boolean).join(" at ") : "";

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6">
      {result && <PrintPortal resume={result.resume} photoUrl={profileData?.profile.personal.photo ?? null} />}

      <div className="mb-6 flex items-start gap-2">
        <Link to={routeId ? `/resumes/${routeId}` : "/resumes"} aria-label="Back" className={buttonClasses({ variant: "ghost", size: "icon", className: "mt-0.5 shrink-0" })}>
          <ArrowLeft className="h-5 w-5" aria-hidden />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold tracking-tight text-fg sm:text-2xl">Tailor your resume to a job</h1>
          <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-fg-muted">
            {jobLabel || "Emphasise what this job wants, using only what you've actually done."}
            {preview?.source === "mock" && step > 1 && step < 4 && <DemoDataBadge reason={preview.mockReason} />}
          </p>
        </div>
      </div>

      <Stepper step={step} maxStep={maxStep} onStep={go} />

      <AnimatePresence mode="wait">
        <motion.div key={step} variants={fadeUp} initial="initial" animate="animate">
          {step === 1 && (
            <JobStep
              linkedJob={linkedJob}
              linkedJobState={linkedJobState}
              onClearLinkedJob={() => {
                params.delete("jobId");
                setParams(params, { replace: true });
              }}
              onPickSavedJob={(id) => {
                params.set("jobId", id);
                setParams(params, { replace: true });
              }}
              manual={manual}
              onManual={setManual}
              savedJobs={savedJobs.data}
              savedJobsLoading={savedJobs.isPending}
              resumes={resumes.data}
              resumesLoading={resumes.isPending}
              resumeId={resumeId}
              onResumeId={setPickedResume}
              fixedResume={!!routeId}
              onCreateFromProfile={() => void createFromProfile()}
              creating={createResume.isPending}
              submitting={tailor.isPending}
              onSubmit={() => void runPreview()}
            />
          )}

          {step === 2 && preview && (
            <>
              <SkillMatch preview={preview} />
              <div className="mt-6 flex flex-wrap justify-between gap-3">
                <Button variant="ghost" onClick={() => go(1)}>
                  Change job
                </Button>
                <Button variant="brand" onClick={() => go(3)} disabled={preview.changes.length === 0}>
                  {preview.changes.length ? `Review ${preview.changes.length} suggested change${preview.changes.length === 1 ? "" : "s"}` : "No changes to suggest"}
                </Button>
              </div>
            </>
          )}

          {step === 3 && preview && (
            <>
              <ChangeList
                changes={preview.changes}
                accepted={accepted}
                edits={edits}
                onToggle={(id, on) =>
                  setAccepted((prev) => {
                    const next = new Set(prev);
                    if (on) next.add(id);
                    else next.delete(id);
                    return next;
                  })
                }
                onAll={(on) => setAccepted(new Set(on ? preview.changes.map((c) => c.id) : []))}
                onEdit={(id, text) =>
                  setEdits((prev) => {
                    const next = { ...prev };
                    if (text == null) delete next[id];
                    else next[id] = text;
                    return next;
                  })
                }
              />
              <div className="sticky bottom-0 z-10 -mx-4 mt-6 flex items-center justify-between gap-3 border-t border-border bg-bg/90 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-card sm:border sm:px-5">
                <Button variant="ghost" onClick={() => go(2)}>
                  Back
                </Button>
                <Button variant="brand" loading={apply.isPending} disabled={acceptedCount === 0} onClick={() => void runApply()}>
                  Create tailored version ({acceptedCount})
                </Button>
              </div>
            </>
          )}

          {step === 4 && result && (
            <>
              <TailorResult result={result} onPrint={printPdf} />
              <div className="mt-8 text-center">
                <Button variant="ghost" size="sm" leftIcon={<RotateCcw className="h-4 w-4" aria-hidden />} onClick={restart}>
                  Tailor for another job
                </Button>
              </div>
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
