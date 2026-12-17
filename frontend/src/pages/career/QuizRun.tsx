import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, Clock, RotateCcw, Send, X } from "lucide-react";
import { Container } from "../../components/layout/PageHeader";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { buttonClasses } from "../../components/ui/buttonStyles";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { FormAlert } from "../../components/ui/Alert";
import { Skeleton } from "../../components/ui/Skeleton";
import { Divya } from "../../components/divya/Divya";
import { ScoreBarChart } from "../../components/career/ScoreBarChart";
import { useQuizAttempt, useSubmitQuest } from "../../hooks/career/useQuests";
import { ApiError } from "../../lib/api";
import { DIFFICULTY_LABELS, formatClock, formatDuration, quizMessage, timerAnnouncement, trackMeta } from "../../lib/career/quests";
import { cn } from "../../lib/cn";
import { moodForScore } from "../../lib/divya";
import { errorMessage } from "../../lib/errors";
import { fadeUp } from "../../lib/motion";
import type { QuizAttempt, QuizQuestion } from "../../types/career/quests";

const storageKey = (id: string) => `rjm-quest-${id}`;

function loadSaved(id: string): Record<string, number> {
  try {
    const raw = sessionStorage.getItem(storageKey(id));
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export default function QuizRun() {
  const { attemptId } = useParams();
  const query = useQuizAttempt(attemptId);

  if (query.isPending) {
    return (
      <Container>
        <div className="mx-auto max-w-3xl" aria-busy="true">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="mt-6 h-3 w-full" />
          <Skeleton className="mt-8 h-24" />
          <Skeleton className="mt-4 h-56" />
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
          title={notFound ? "Quiz not found" : "Couldn't load this quiz"}
          description={notFound ? "It may belong to another account, or the link is wrong." : "Check your connection and try again."}
          action={
            <Link to="/quests" className={buttonClasses()}>
              Back to quests
            </Link>
          }
        />
      </Container>
    );
  }
  return (
    <Container>
      <div className="mx-auto max-w-3xl">
        <Link to="/quests" className="mb-6 inline-flex items-center gap-1.5 rounded text-sm font-medium text-fg-muted hover:text-fg">
          <ArrowLeft className="h-4 w-4" aria-hidden /> All quests
        </Link>
        {query.data.status === "submitted" ? (
          <QuizReview attempt={query.data} />
        ) : (
          <QuizPlayer key={query.data.id} attempt={query.data} onConflict={() => void query.refetch()} />
        )}
      </div>
    </Container>
  );
}

/* ─── Taking the quiz ──────────────────────────────────────────────────────── */

function QuizPlayer({ attempt, onConflict }: { attempt: QuizAttempt; onConflict: () => void }) {
  const total = attempt.questions.length;
  const meta = trackMeta(attempt.track);
  const submit = useSubmitQuest(attempt.id);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>(() => loadSaved(attempt.id));
  const [remaining, setRemaining] = useState(attempt.remainingSec);
  const [announcement, setAnnouncement] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [deadline] = useState(() => Date.now() + attempt.remainingSec * 1000);
  const submitted = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const progressId = useId();

  const question = attempt.questions[index]!;
  const answeredCount = attempt.questions.filter((q) => answers[q.id] !== undefined).length;
  const unanswered = total - answeredCount;
  const low = remaining <= 30;

  const doSubmit = useCallback(
    (auto = false) => {
      if (submitted.current) return;
      submitted.current = true;
      if (auto) setAnnouncement("Time is up. Submitting your answers.");
      const elapsed = attempt.timeLimitSec - Math.max(0, (deadline - Date.now()) / 1000);
      submit.mutate(
        {
          responses: attempt.questions.map((q) => ({ questionId: q.id, choiceIndex: answers[q.id] ?? null })),
          durationSec: Math.max(0, Math.round(elapsed)),
        },
        {
          onSuccess: () => {
            try {
              sessionStorage.removeItem(storageKey(attempt.id));
            } catch {
              /* storage unavailable */
            }
          },
          onError: (err) => {
            submitted.current = false;
            if (err instanceof ApiError && err.status === 409) onConflict();
          },
        },
      );
    },
    [answers, attempt, deadline, onConflict, submit],
  );

  // Latest submit function for the timer callback (which is set up once).
  const submitRef = useRef(doSubmit);
  useEffect(() => {
    submitRef.current = doSubmit;
  }, [doSubmit]);

  // Countdown. Re-derived from a fixed deadline so a throttled background tab stays accurate.
  // Screen readers hear only checkpoints (5 min, 2 min, 1 min, 30 s, 10 s), never every second.
  useEffect(() => {
    let prev = attempt.remainingSec;
    const tick = () => {
      const next = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      const msg = timerAnnouncement(prev, next);
      if (msg) setAnnouncement(msg);
      prev = next;
      setRemaining(next);
      if (next <= 0) submitRef.current(true);
    };
    const t = window.setInterval(tick, 1000);
    return () => window.clearInterval(t);
  }, [deadline, attempt.remainingSec]);

  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey(attempt.id), JSON.stringify(answers));
    } catch {
      /* storage unavailable */
    }
  }, [answers, attempt.id]);

  // Move focus to the new question after Next/Previous (not on first load).
  useEffect(() => {
    if (moved.current) headingRef.current?.focus();
  }, [index]);

  const choose = useCallback((qid: string, choice: number) => {
    setConfirming(false);
    setAnswers((a) => ({ ...a, [qid]: choice }));
  }, []);

  // 1–4 select an option (ignored while typing in a field or with modifier keys).
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName) && (el as HTMLInputElement).type !== "radio")) return;
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= question.options.length) {
        e.preventDefault();
        choose(question.id, n - 1);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [question, choose]);

  function go(i: number) {
    moved.current = true;
    setConfirming(false);
    setIndex(Math.max(0, Math.min(total - 1, i)));
  }

  const isLast = index === total - 1;

  return (
    <>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-fg sm:text-3xl">{meta.title}</h1>
          <p className="mt-1 text-sm text-fg-muted">
            {attempt.topic || "All topics"} · {DIFFICULTY_LABELS[attempt.difficulty]} · {total} questions
          </p>
          {attempt.requestedSource === "ai" && attempt.source !== "gemini" && (
            <p className="mt-2 text-sm text-fg-muted">AI questions weren't available right now, so these come from the curated bank.</p>
          )}
          {attempt.note && <p className="mt-2 text-sm text-fg-muted">{attempt.note}</p>}
        </div>
        <div
          className={cn(
            "inline-flex shrink-0 items-center gap-2 self-start rounded-full border px-3.5 py-1.5 text-base font-semibold tabular-nums",
            low ? "border-transparent bg-danger-soft text-danger" : "border-border bg-surface text-fg",
          )}
        >
          <Clock className="h-4 w-4" aria-hidden />
          <span aria-hidden>{formatClock(remaining)}</span>
          <span className="sr-only">Time left: {formatDuration(remaining)}</span>
        </div>
      </div>
      <p className="sr-only" aria-live="polite" role="status">
        {announcement}
      </p>

      <div className="mb-6">
        <div className="mb-1.5 flex justify-between text-sm">
          <span id={progressId} className="font-medium text-fg">
            Question {index + 1} of {total}
          </span>
          <span className="tabular-nums text-fg-muted">{answeredCount} answered</span>
        </div>
        <div
          role="progressbar"
          aria-labelledby={progressId}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={answeredCount}
          aria-valuetext={`${answeredCount} of ${total} answered`}
          className="h-2 overflow-hidden rounded-full bg-surface-2"
        >
          <motion.div
            className="h-full rounded-full bg-accent"
            initial={false}
            animate={{ width: `${(answeredCount / total) * 100}%` }}
            transition={{ duration: 0.3, ease: "easeOut" }}
          />
        </div>
      </div>

      <motion.div key={question.id} variants={fadeUp} initial="initial" animate="animate">
        <Card>
          <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">{question.topic}</p>
          <fieldset className="mt-2 min-w-0">
            <legend className="w-full">
              <h2 ref={headingRef} tabIndex={-1} className="whitespace-pre-line break-words text-lg font-semibold text-fg focus:outline-none">
                {question.text}
              </h2>
            </legend>
            <p className="mt-1 text-sm text-fg-muted">Choose one. Tip: press 1–4 on your keyboard.</p>
            <div className="mt-4 grid gap-2.5">
              {question.options.map((opt, i) => {
                const checked = answers[question.id] === i;
                return (
                  <label
                    key={i}
                    className={cn(
                      "flex min-w-0 cursor-pointer items-start gap-3 rounded-lg border px-3.5 py-3 text-sm transition-colors",
                      "has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-brand/20",
                      checked ? "border-accent bg-accent-soft text-fg" : "border-border bg-surface text-fg hover:border-border-strong hover:bg-surface-2",
                    )}
                  >
                    <input
                      type="radio"
                      name={`q-${question.id}`}
                      value={i}
                      checked={checked}
                      onChange={() => choose(question.id, i)}
                      className="sr-only"
                    />
                    <span
                      aria-hidden
                      className={cn(
                        "flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-xs font-semibold tabular-nums",
                        checked ? "border-accent bg-accent text-accent-fg" : "border-border text-fg-muted",
                      )}
                    >
                      {i + 1}
                    </span>
                    <span className="min-w-0 break-words pt-0.5">{opt}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        </Card>
      </motion.div>

      <FormAlert message={submit.isError ? errorMessage(submit.error) : null} />

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" onClick={() => go(index - 1)} disabled={index === 0} leftIcon={<ArrowLeft className="h-4 w-4" aria-hidden />}>
          Previous
        </Button>
        {isLast || confirming ? (
          confirming ? (
            <div className="flex flex-wrap items-center justify-end gap-2" role="group" aria-label="Confirm submit">
              <span className="text-sm text-fg-muted" role="status">
                {unanswered} unanswered. Submit anyway?
              </span>
              <Button variant="ghost" onClick={() => setConfirming(false)}>
                Keep going
              </Button>
              <Button onClick={() => doSubmit()} loading={submit.isPending} leftIcon={<Send className="h-4 w-4" aria-hidden />}>
                Submit anyway
              </Button>
            </div>
          ) : (
            <Button
              onClick={() => (unanswered > 0 ? setConfirming(true) : doSubmit())}
              loading={submit.isPending}
              leftIcon={<Send className="h-4 w-4" aria-hidden />}
            >
              Submit answers
            </Button>
          )
        ) : (
          <Button onClick={() => go(index + 1)}>
            Next <ArrowRight className="h-4 w-4" aria-hidden />
          </Button>
        )}
      </div>

      <nav aria-label="Jump to question" className="mt-8">
        <ol className="flex flex-wrap gap-2">
          {attempt.questions.map((q, i) => {
            const done = answers[q.id] !== undefined;
            return (
              <li key={q.id}>
                <button
                  type="button"
                  onClick={() => go(i)}
                  aria-current={i === index ? "step" : undefined}
                  aria-label={`Question ${i + 1}${done ? ", answered" : ", not answered"}`}
                  className={cn(
                    "h-9 min-w-9 rounded-full border px-2 text-sm tabular-nums transition-colors",
                    i === index ? "border-accent bg-accent text-accent-fg" : done ? "border-accent bg-accent-soft text-accent-text" : "border-border bg-surface text-fg-muted hover:bg-surface-2",
                  )}
                >
                  {i + 1}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>
      {!isLast && (
        <div className="mt-4 text-right">
          {confirming ? null : (
            <Button variant="ghost" size="sm" onClick={() => (unanswered > 0 ? setConfirming(true) : doSubmit())}>
              Submit early
            </Button>
          )}
        </div>
      )}
    </>
  );
}

/* ─── Review ───────────────────────────────────────────────────────────────── */

function QuizReview({ attempt }: { attempt: QuizAttempt }) {
  const result = attempt.result!;
  const meta = trackMeta(attempt.track);
  const mood = moodForScore(result.score);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <div className="space-y-6">
      <motion.div variants={fadeUp} initial="initial" animate="animate">
        <Card className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <Divya mood={mood} size={96} />
          <div className="min-w-0">
            <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold tracking-tight text-fg focus:outline-none sm:text-3xl">
              {meta.title}: {result.score}%
            </h1>
            <p className="mt-1 text-fg-muted">
              {result.correct} of {result.total} correct · {formatDuration(result.durationSec)}
              {attempt.topic && <> · {attempt.topic}</>} · {DIFFICULTY_LABELS[attempt.difficulty]}
            </p>
            <p className="mt-2 text-fg">{quizMessage(result.score)}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link to={`/quests?track=${attempt.track}`} className={buttonClasses({ size: "sm" })}>
                <RotateCcw className="h-4 w-4" aria-hidden /> Try another
              </Link>
              <Link to="/quests?tab=assessments" className={buttonClasses({ variant: "secondary", size: "sm" })}>
                All attempts
              </Link>
            </div>
          </div>
        </Card>
      </motion.div>

      {result.topicBreakdown.length > 0 && (
        <ScoreBarChart
          title="Score by topic"
          description="Percentage of questions you got right in each topic of this quiz."
          rows={result.topicBreakdown.map((t) => ({
            label: t.topic,
            value: t.total ? Math.round((t.correct / t.total) * 100) : 0,
            detail: `${t.correct}/${t.total}`,
          }))}
          valueHeader="Correct"
        />
      )}

      <section aria-labelledby="review-heading">
        <h2 id="review-heading" className="mb-4 text-lg font-semibold text-fg">
          Review answers
        </h2>
        <ol className="space-y-4">
          {attempt.questions.map((q, i) => (
            <li key={q.id}>
              <ReviewItem q={q} n={i + 1} />
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

function ReviewItem({ q, n }: { q: QuizQuestion; n: number }) {
  const unanswered = q.choiceIndex == null;
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium text-fg-muted">Question {n}</span>
        <Badge tone={q.correct ? "success" : unanswered ? "warning" : "danger"}>{q.correct ? "Correct" : unanswered ? "Not answered" : "Incorrect"}</Badge>
        <span className="text-xs text-fg-muted">{q.topic}</span>
      </div>
      <h3 className="mt-2 whitespace-pre-line break-words font-medium text-fg">{q.text}</h3>
      <ul className="mt-3 space-y-1.5 text-sm">
        {q.options.map((opt, i) => {
          const isAnswer = i === q.answerIndex;
          const isChoice = i === q.choiceIndex;
          return (
            <li
              key={i}
              className={cn(
                "flex items-start gap-2 rounded-md px-2.5 py-1.5",
                isAnswer ? "bg-success-soft text-fg" : isChoice ? "bg-danger-soft text-fg" : "text-fg-muted",
              )}
            >
              {isAnswer ? (
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
              ) : isChoice ? (
                <X className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden />
              ) : (
                <span className="h-4 w-4 shrink-0" aria-hidden />
              )}
              <span className="min-w-0 break-words">
                {opt}
                {isAnswer && <span className="ml-1 font-medium text-success">(correct answer)</span>}
                {isChoice && !isAnswer && <span className="ml-1 font-medium text-danger">(your answer)</span>}
                {isChoice && isAnswer && <span className="sr-only"> (your answer)</span>}
              </span>
            </li>
          );
        })}
      </ul>
      {q.explanation && (
        <p className="mt-3 rounded-lg bg-surface-2 px-3 py-2 text-sm text-fg">
          <span className="font-medium">Why: </span>
          {q.explanation}
        </p>
      )}
    </Card>
  );
}
