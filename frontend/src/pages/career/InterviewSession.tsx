import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { Link, useParams } from "react-router";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Flag, RotateCcw, Send } from "lucide-react";
import { Container } from "../../components/layout/PageHeader";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { buttonClasses } from "../../components/ui/buttonStyles";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { FormAlert } from "../../components/ui/Alert";
import { fieldClasses } from "../../components/ui/Input";
import { Skeleton } from "../../components/ui/Skeleton";
import { ScoreRing } from "../../components/analysis/ScoreRing";
import { DemoDataBadge } from "../../components/analysis/DemoDataBadge";
import { Divya } from "../../components/divya/Divya";
import { AnswerFeedbackCard } from "../../components/career/AnswerFeedbackCard";
import { VoiceInputButton } from "../../components/career/VoiceInputButton";
import { useAnswerQuestion, useCompleteInterview, useInterview } from "../../hooks/career/useInterviews";
import { useSpeechInput } from "../../hooks/career/useSpeechInput";
import { useToast } from "../../hooks/useToast";
import { ApiError } from "../../lib/api";
import { ANSWER_MAX, ANSWER_MIN, QUESTION_TYPE_LABELS, feedbackTone, readinessMessage } from "../../lib/career/interview";
import { cn } from "../../lib/cn";
import type { DivyaMood } from "../../lib/divya";
import { errorMessage, fieldErrors } from "../../lib/errors";
import { fadeUp } from "../../lib/motion";
import type { InterviewAnswer, InterviewQuestion, InterviewSession } from "../../types/career/interview";

export default function InterviewSessionPage() {
  const { id } = useParams();
  const query = useInterview(id);

  if (query.isPending) {
    return (
      <Container>
        <div className="mx-auto max-w-3xl" aria-busy="true">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="mt-6 h-3 w-full" />
          <Skeleton className="mt-8 h-28" />
          <Skeleton className="mt-4 h-48" />
        </div>
      </Container>
    );
  }
  if (query.isError) {
    const notFound = query.error instanceof ApiError && query.error.status === 404;
    return (
      <Container>
        <EmptyState
          illustration={<Divya mood="encouraging" size={96} />}
          title={notFound ? "Interview not found" : "Couldn't load this interview"}
          description={notFound ? "It may have been deleted." : "Check your connection and try again."}
          action={
            <Link to="/interview" className={buttonClasses()}>
              Back to interviews
            </Link>
          }
        />
      </Container>
    );
  }
  return <SessionView session={query.data} />;
}

function Bubble({ from, children, className }: { from: "divya" | "you"; children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "max-w-[85%] rounded-2xl px-4 py-3 text-sm sm:text-base",
        from === "divya" ? "rounded-tl-md bg-surface-2 text-fg" : "ml-auto rounded-tr-md bg-accent text-accent-fg",
        className,
      )}
    >
      {children}
    </div>
  );
}

function SessionView({ session }: { session: InterviewSession }) {
  const total = session.questions.length;
  const answers = new Map(session.answers.map((a) => [a.questionId, a]));
  const firstUnanswered = session.questions.findIndex((q) => !answers.has(q.id));
  const [viewing, setViewing] = useState<number | null>(null);
  const [focusQuestion, setFocusQuestion] = useState(false);
  const index = Math.min(total - 1, viewing ?? (firstUnanswered === -1 ? total - 1 : firstUnanswered));
  const complete = useCompleteInterview(session.id);
  const toast = useToast();
  const progressId = useId();

  const answered = session.answers.length;
  const finished = session.status === "completed";

  function finish() {
    complete.mutate(undefined, {
      onSuccess: () => toast("Interview finished. Here's your readiness."),
      onError: (err) => toast(errorMessage(err) ?? "Couldn't finish the interview.", "error"),
    });
  }

  function goTo(i: number) {
    setViewing(i);
    setFocusQuestion(true);
  }

  return (
    <Container>
      <div className="mx-auto max-w-3xl">
        <Link to="/interview" className="mb-6 inline-flex items-center gap-1.5 rounded text-sm font-medium text-fg-muted hover:text-fg">
          <ArrowLeft className="h-4 w-4" aria-hidden /> All interviews
        </Link>

        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight text-fg sm:text-3xl">{session.jobTitle || "Mock interview"}</h1>
              {session.source === "mock" && <DemoDataBadge reason={session.mockReason} />}
            </div>
            <p className="mt-1 text-sm text-fg-muted">Mock interview with Divya · {total} questions</p>
          </div>
          {!finished && answered > 0 && (
            <Button variant="secondary" size="sm" onClick={finish} loading={complete.isPending} leftIcon={<Flag className="h-4 w-4" aria-hidden />}>
              Finish interview
            </Button>
          )}
        </div>

        <div className="mb-8">
          <div className="mb-1.5 flex justify-between text-sm">
            <span id={progressId} className="font-medium text-fg">
              Progress
            </span>
            <span className="tabular-nums text-fg-muted">
              {answered} of {total} answered
            </span>
          </div>
          <div
            role="progressbar"
            aria-labelledby={progressId}
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={answered}
            aria-valuetext={`${answered} of ${total} questions answered`}
            className="h-2 overflow-hidden rounded-full bg-surface-2"
          >
            <motion.div
              className="h-full rounded-full bg-accent"
              initial={false}
              animate={{ width: `${total ? (answered / total) * 100 : 0}%` }}
              transition={{ duration: 0.35, ease: "easeOut" }}
            />
          </div>
        </div>

        {finished ? (
          <Results session={session} answers={answers} />
        ) : (
          <>
            {index > 0 && (
              <nav aria-label="Previous questions" className="mb-6">
                <ol className="flex flex-wrap gap-2">
                  {session.questions.slice(0, index).map((q, i) => {
                    const a = answers.get(q.id);
                    return (
                      <li key={q.id}>
                        <button
                          type="button"
                          onClick={() => goTo(i)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-sm text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
                        >
                          Q{i + 1}
                          {a ? <span className="tabular-nums">· {a.feedback.score}/10</span> : <span>· skipped</span>}
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </nav>
            )}
            <QuestionStep
              key={session.questions[index]!.id}
              session={session}
              question={session.questions[index]!}
              index={index}
              existing={answers.get(session.questions[index]!.id)}
              focusOnMount={focusQuestion}
              onAnswered={() => setViewing(index)}
              onNext={() => goTo(index + 1)}
              onFinish={finish}
              finishing={complete.isPending}
            />
          </>
        )}
      </div>
    </Container>
  );
}

function QuestionStep({
  session,
  question,
  index,
  existing,
  focusOnMount,
  onAnswered,
  onNext,
  onFinish,
  finishing,
}: {
  session: InterviewSession;
  question: InterviewQuestion;
  index: number;
  existing: InterviewAnswer | undefined;
  focusOnMount: boolean;
  /** Keeps this question on screen so its feedback shows before moving on. */
  onAnswered: () => void;
  onNext: () => void;
  onFinish: () => void;
  finishing: boolean;
}) {
  const total = session.questions.length;
  const isLast = index === total - 1;
  const answer = useAnswerQuestion(session.id);
  const [draft, setDraft] = useState("");
  const [retrying, setRetrying] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const questionRef = useRef<HTMLHeadingElement>(null);
  const feedbackRef = useRef<HTMLHeadingElement>(null);
  const textareaId = useId();
  const helpId = useId();
  const voiceStatusId = useId();
  const feedbackHeadingId = useId();
  const speech = useSpeechInput((text) => setDraft((d) => (d.trim() ? `${d.trimEnd()} ${text}` : text)));

  useEffect(() => {
    if (focusOnMount) questionRef.current?.focus();
  }, [focusOnMount]);

  const showFeedback = existing && !retrying;
  const tone = existing ? feedbackTone(existing.feedback.score) : null;
  const mood: DivyaMood = answer.isPending ? "thinking" : !showFeedback ? "idle" : tone === "success" ? "happy" : tone === "danger" ? "encouraging" : "idle";
  const serverError = fieldErrors(answer.error).answer;
  const len = draft.trim().length;

  function submit(e?: FormEvent) {
    e?.preventDefault();
    if (len < ANSWER_MIN) {
      setLocalError(`Write a little more (at least ${ANSWER_MIN} characters).`);
      return;
    }
    setLocalError(null);
    if (speech.listening) speech.stop();
    // Pin this question first, so the saved answer doesn't jump the view to the next one.
    onAnswered();
    answer.mutate(
      { questionId: question.id, answer: draft.trim() },
      {
        onSuccess: () => {
          setRetrying(false);
          setDraft("");
          // Wait a frame for the card to render, then move focus to it.
          requestAnimationFrame(() => feedbackRef.current?.focus());
        },
      },
    );
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit();
  }

  const status = answer.isPending
    ? "Divya is reviewing your answer…"
    : showFeedback
      ? `Feedback ready: ${existing.feedback.score} out of 10.`
      : `Question ${index + 1} of ${total}.`;

  return (
    <section aria-labelledby={`${textareaId}-q`}>
      <p role="status" aria-live="polite" className="sr-only">
        {status}
      </p>

      <motion.div variants={fadeUp} initial="initial" animate="animate" className="flex items-start gap-3">
        <Divya mood={mood} size={48} />
        <Bubble from="divya">
          <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs text-fg-muted">
            <span className="font-medium">
              Question {index + 1} of {total}
            </span>
            <Badge tone="accent">{QUESTION_TYPE_LABELS[question.type]}</Badge>
          </div>
          <h2 id={`${textareaId}-q`} ref={questionRef} tabIndex={-1} className="font-medium text-fg focus:outline-none">
            {question.text}
          </h2>
          {question.whyAsked && (
            <details className="mt-2 text-sm">
              <summary className="cursor-pointer rounded text-accent-text">Why they ask this</summary>
              <p className="mt-1.5 text-fg-muted">{question.whyAsked}</p>
            </details>
          )}
        </Bubble>
      </motion.div>

      {showFeedback ? (
        <div className="mt-5 space-y-5">
          <motion.div variants={fadeUp} initial="initial" animate="animate">
            <Bubble from="you" className="whitespace-pre-line">
              <span className="sr-only">Your answer: </span>
              {existing.answer}
            </Bubble>
          </motion.div>
          <motion.div variants={fadeUp} initial="initial" animate="animate">
            <AnswerFeedbackCard ref={feedbackRef} answer={existing} headingId={feedbackHeadingId} />
          </motion.div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
            <Button variant="ghost" onClick={() => { setDraft(existing.answer); setRetrying(true); }} leftIcon={<RotateCcw className="h-4 w-4" aria-hidden />}>
              Try this one again
            </Button>
            {isLast ? (
              <Button onClick={onFinish} loading={finishing} leftIcon={<Flag className="h-4 w-4" aria-hidden />}>
                See my readiness
              </Button>
            ) : (
              <Button onClick={onNext}>
                Next question <ArrowRight className="h-4 w-4" aria-hidden />
              </Button>
            )}
          </div>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="mt-5">
          <FormAlert message={answer.isError && !serverError ? errorMessage(answer.error) : null} />
          <Card className="p-4 sm:p-5">
            <label htmlFor={textareaId} className="mb-1.5 block text-sm font-medium text-fg">
              Your answer
            </label>
            <textarea
              id={textareaId}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                if (localError && e.target.value.trim().length >= ANSWER_MIN) setLocalError(null);
              }}
              onKeyDown={onKeyDown}
              rows={7}
              maxLength={ANSWER_MAX}
              disabled={answer.isPending}
              placeholder={
                question.type === "behavioural"
                  ? "Use STAR: the situation, your task, the actions you took, and the result…"
                  : "Answer as you would out loud. Specific examples beat general claims…"
              }
              aria-invalid={localError || serverError ? true : undefined}
              aria-describedby={helpId}
              className={cn(fieldClasses, "min-h-40 resize-y", localError || serverError ? "border-danger" : "border-border")}
            />
            <div id={helpId} className="mt-1.5 flex justify-between gap-4 text-sm">
              <span className={localError || serverError ? "text-danger" : "text-fg-muted"}>
                {localError ?? serverError ?? "Ctrl/⌘ + Enter to send."}
              </span>
              <span className="shrink-0 tabular-nums text-fg-muted">
                {draft.length.toLocaleString()} / {ANSWER_MAX.toLocaleString()}
              </span>
            </div>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <VoiceInputButton
                supported={speech.supported}
                listening={speech.listening}
                interim={speech.interim}
                error={speech.error}
                onToggle={speech.listening ? speech.stop : speech.start}
                disabled={answer.isPending}
                statusId={voiceStatusId}
              />
              <div className="flex gap-2 sm:ml-auto">
                {retrying && (
                  <Button variant="ghost" onClick={() => { setRetrying(false); setDraft(""); }}>
                    Cancel
                  </Button>
                )}
                {!retrying && !isLast && (
                  <Button variant="ghost" onClick={onNext} disabled={answer.isPending}>
                    Skip
                  </Button>
                )}
                <Button type="submit" loading={answer.isPending} leftIcon={<Send className="h-4 w-4" aria-hidden />}>
                  {answer.isPending ? "Reviewing…" : "Send answer"}
                </Button>
              </div>
            </div>
          </Card>
        </form>
      )}
    </section>
  );
}

function Results({ session, answers }: { session: InterviewSession; answers: Map<string, InterviewAnswer> }) {
  const r = session.readiness;
  const mood: DivyaMood = r >= 75 ? "happy" : r < 50 ? "encouraging" : "idle";
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <div className="space-y-6">
      <motion.div variants={fadeUp} initial="initial" animate="animate">
        <Card className="flex flex-col items-center gap-6 text-center sm:flex-row sm:text-left">
          <div className="flex flex-col items-center">
            <h2 ref={headingRef} tabIndex={-1} className="mb-3 text-sm font-medium text-fg-muted focus:outline-none">
              Interview readiness
            </h2>
            <ScoreRing score={r} size={152} />
          </div>
          <div className="flex items-start gap-3 text-left">
            <Divya mood={mood} size={56} />
            <p className="rounded-2xl rounded-tl-md bg-surface-2 px-4 py-3 text-sm text-fg">
              {readinessMessage(r)}
              <span className="mt-2 block text-fg-muted">
                You answered {session.answers.length} of {session.questions.length} questions.
              </span>
            </p>
          </div>
        </Card>
      </motion.div>

      <section aria-labelledby="answers-review">
        <h2 id="answers-review" className="mb-3 text-lg font-semibold text-fg">
          Your answers
        </h2>
        <ol className="space-y-3">
          {session.questions.map((q, i) => {
            const a = answers.get(q.id);
            return (
              <li key={q.id}>
                <details className="group rounded-card border border-border bg-surface shadow-card">
                  <summary className="flex cursor-pointer list-none items-start gap-3 rounded-card p-4">
                    <span className="mt-0.5 shrink-0 text-sm font-medium tabular-nums text-fg-muted">Q{i + 1}</span>
                    <span className="min-w-0 flex-1 text-sm text-fg">{q.text}</span>
                    {a ? (
                      <Badge tone={feedbackTone(a.feedback.score)} className="shrink-0 tabular-nums">
                        {a.feedback.score}/10
                      </Badge>
                    ) : (
                      <Badge className="shrink-0">Skipped</Badge>
                    )}
                  </summary>
                  {a && (
                    <div className="space-y-4 border-t border-border p-4">
                      <Bubble from="you" className="whitespace-pre-line">
                        <span className="sr-only">Your answer: </span>
                        {a.answer}
                      </Bubble>
                      <AnswerFeedbackCard answer={a} headingId={`review-${q.id}`} />
                    </div>
                  )}
                </details>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="flex justify-center">
        <Link to="/interview" className={buttonClasses()}>
          Practise another interview
        </Link>
      </div>
    </div>
  );
}
