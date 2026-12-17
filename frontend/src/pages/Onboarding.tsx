import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, RotateCw } from "lucide-react";
import { Container, PageHeader } from "../components/layout/PageHeader";
import { Card } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Skeleton } from "../components/ui/Skeleton";
import { EmptyState } from "../components/ui/EmptyState";
import { FormAlert } from "../components/ui/Alert";
import { StepIndicator } from "../components/profile/StepIndicator";
import { StepForm } from "../components/profile/StepForms";
import { ResumeImport } from "../components/profile/ResumeImport";
import { useProfile, useUpdateProfile } from "../hooks/useProfile";
import { useToast } from "../hooks/useToast";
import { errorMessage, fieldErrors } from "../lib/errors";
import { durations, ease } from "../lib/motion";
import {
  STEPS,
  draftFromProfile,
  importPayload,
  isStepId,
  mergeSaved,
  stepIndex,
  stepPayload,
  validateStep,
  type FieldErrors,
} from "../lib/profile";
import type { Profile, ProfileDraft, StepId } from "../types/profile";

export default function Onboarding() {
  const { data, isPending, isError, error, refetch, isRefetching } = useProfile();

  if (isPending) return <OnboardingSkeleton />;
  if (isError) {
    return (
      <Container className="max-w-3xl">
        <EmptyState
          title="We couldn't load your profile"
          description={errorMessage(error) ?? undefined}
          action={
            <Button onClick={() => refetch()} loading={isRefetching} leftIcon={<RotateCw className="h-4 w-4" aria-hidden />}>
              Try again
            </Button>
          }
        />
      </Container>
    );
  }
  return <Wizard key={data.profile.id} profile={data.profile} />;
}

function Wizard({ profile }: { profile: Profile }) {
  const navigate = useNavigate();
  const toast = useToast();
  const update = useUpdateProfile();
  const [params, setParams] = useSearchParams();
  const fromUrl = params.get("step");
  const [step, setStep] = useState<StepId>(isStepId(fromUrl) ? fromUrl : profile.onboarding.currentStep);
  const [direction, setDirection] = useState(1);
  const [draft, setDraftState] = useState<ProfileDraft>(() => draftFromProfile(profile));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [importing, setImporting] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const firstRender = useRef(true);

  const index = stepIndex(step);
  const meta = STEPS[index]!;
  const next = STEPS[index + 1]?.id;
  const prev = STEPS[index - 1]?.id;
  const isLast = !next;

  // Move focus to the new step's heading so screen readers announce it.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step, importing]);

  const setDraft = (fn: (d: ProfileDraft) => ProfileDraft) => setDraftState((d) => fn(d));

  function goTo(target: StepId) {
    setDirection(stepIndex(target) >= index ? 1 : -1);
    setErrors({});
    setImporting(false);
    setStep(target);
    setParams({ step: target }, { replace: true });
  }

  function showErrors(e: FieldErrors) {
    setErrors(e);
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
  }

  function finish() {
    toast("Your profile is set up");
    navigate("/profile");
  }

  function saveAndContinue() {
    const clientErrors = validateStep(step, draft);
    if (Object.keys(clientErrors).length) return showErrors(clientErrors);

    const payload = stepPayload(step, draft);
    update.mutate(
      { ...payload, onboarding: { completedStep: step, currentStep: next ?? step, ...(isLast ? { completed: true } : {}) } },
      {
        onSuccess: ({ profile: saved }) => {
          setDraftState((d) => mergeSaved(d, saved, payload));
          setErrors({});
          if (isLast) finish();
          else goTo(next);
        },
        onError: (err) => showErrors(fieldErrors(err)),
      },
    );
  }

  function skip() {
    update.mutate(isLast ? { onboarding: { completed: true } } : { onboarding: { currentStep: next } }, {
      onSuccess: () => (isLast ? finish() : goTo(next)),
    });
  }

  function applyImport(nextDraft: ProfileDraft) {
    const payload = importPayload(nextDraft);
    update.mutate(payload, {
      onSuccess: ({ profile: saved }) => {
        setDraftState(mergeSaved(nextDraft, saved, payload));
        setImporting(false);
        toast("Resume details added. Check each step as you go.");
      },
    });
  }

  const serverMessage = update.isError && !Object.keys(fieldErrors(update.error)).length ? errorMessage(update.error) : null;

  return (
    <Container className="max-w-4xl">
      <PageHeader title="Set up your profile" description="A few quick steps. Your progress is saved after each one, so you can stop any time." />
      <div className="space-y-6">
        <StepIndicator current={step} completed={profile.onboarding.completedSteps} onSelect={goTo} />

        <AnimatePresence mode="wait" initial={false} custom={direction}>
          <motion.div
            key={importing ? "import" : step}
            custom={direction}
            initial={{ opacity: 0, x: 24 * direction }}
            animate={{ opacity: 1, x: 0, transition: { duration: durations.base, ease } }}
            exit={{ opacity: 0, x: -16 * direction, transition: { duration: durations.fast, ease } }}
          >
            {importing ? (
              <div className="space-y-4">
                <h2 ref={headingRef} tabIndex={-1} className="text-xl font-semibold tracking-tight text-fg focus:outline-none">
                  Import from your resume
                </h2>
                <ResumeImport
                  draft={draft}
                  onApply={applyImport}
                  onCancel={() => setImporting(false)}
                  saving={update.isPending}
                  saveError={update.error}
                />
              </div>
            ) : (
              <Card className="p-5 sm:p-8">
                <form
                  ref={formRef}
                  noValidate
                  onSubmit={(e) => {
                    e.preventDefault();
                    saveAndContinue();
                  }}
                  aria-labelledby="onboarding-step-title"
                >
                  <div className="mb-6">
                    <h2
                      id="onboarding-step-title"
                      ref={headingRef}
                      tabIndex={-1}
                      className="text-xl font-semibold tracking-tight text-fg focus:outline-none"
                    >
                      {meta.title}
                    </h2>
                    <p className="mt-1 text-sm text-fg-muted">{meta.description}</p>
                  </div>

                  <FormAlert message={serverMessage} />
                  {Object.keys(errors).length > 0 && (
                    <p role="alert" className="sr-only">
                      Please fix the highlighted fields.
                    </p>
                  )}

                  <StepForm
                    step={step}
                    draft={draft}
                    setDraft={setDraft}
                    errors={errors}
                    photo={profile.personal.photo}
                    onImport={step === "personal" || step === "experience" ? () => setImporting(true) : undefined}
                  />

                  <div className="mt-8 flex flex-col-reverse gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
                    <Button variant="ghost" onClick={() => prev && goTo(prev)} disabled={!prev || update.isPending} leftIcon={<ArrowLeft className="h-4 w-4" aria-hidden />}>
                      Back
                    </Button>
                    <div className="flex flex-col-reverse gap-3 sm:flex-row">
                      <Button variant="secondary" onClick={skip} disabled={update.isPending}>
                        Skip for now
                      </Button>
                      <Button type="submit" loading={update.isPending}>
                        {isLast ? "Save & finish" : "Save & continue"}
                        {isLast ? <Check className="h-4 w-4" aria-hidden /> : <ArrowRight className="h-4 w-4" aria-hidden />}
                      </Button>
                    </div>
                  </div>
                </form>
              </Card>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </Container>
  );
}

function OnboardingSkeleton() {
  return (
    <Container className="max-w-4xl">
      <div aria-busy="true" aria-label="Loading your profile" className="space-y-6">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-2 w-full rounded-full" />
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {STEPS.map((s) => (
            <Skeleton key={s.id} className="h-12" />
          ))}
        </div>
        <Card className="space-y-4">
          <Skeleton className="h-6 w-48" />
          <div className="grid gap-4 sm:grid-cols-2">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-16" />
            ))}
          </div>
        </Card>
      </div>
    </Container>
  );
}
