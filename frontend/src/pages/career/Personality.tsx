import { useEffect, useId, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Info, RotateCcw, Send } from "lucide-react";
import { Container, PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/Button";
import { Card, CardDescription, CardTitle } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { FormAlert } from "../../components/ui/Alert";
import { Skeleton } from "../../components/ui/Skeleton";
import { Divya } from "../../components/divya/Divya";
import { ScoreBarChart } from "../../components/career/ScoreBarChart";
import { usePersonalityItems, usePersonalityLatest, useSubmitPersonality } from "../../hooks/career/useQuests";
import { LIKERT, PERSONALITY_DISCLAIMER } from "../../lib/career/quests";
import { cn } from "../../lib/cn";
import { errorMessage } from "../../lib/errors";
import { fadeUp } from "../../lib/motion";
import { formatDate } from "../../lib/score";
import type { PersonalityItem, PersonalityResult } from "../../types/career/quests";

const PAGE_SIZE = 5;

function Disclaimer() {
  return (
    <p className="flex items-start gap-2 rounded-lg border border-border bg-surface-2 px-3.5 py-3 text-sm text-fg">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent-text" aria-hidden />
      <span>
        <strong className="font-semibold">{PERSONALITY_DISCLAIMER}</strong> It reflects how you describe your own work style today, and it can change.
        Use it to start a conversation, not to make decisions about yourself or others.
      </span>
    </p>
  );
}

export default function Personality() {
  const latest = usePersonalityLatest();
  const [retaking, setRetaking] = useState(false);

  return (
    <Container>
      <PageHeader
        title="Work-style reflection"
        description="30 short statements about how you like to work, across five everyday dimensions. Takes about five minutes."
      />
      <div className="mx-auto max-w-3xl space-y-6">
        <Disclaimer />
        {latest.isPending ? (
          <Skeleton className="h-80" />
        ) : latest.isError ? (
          <EmptyState
            title="Couldn't load your result"
            description="Check your connection and try again."
            action={<Button variant="secondary" onClick={() => latest.refetch()}>Try again</Button>}
          />
        ) : latest.data && !retaking ? (
          <ResultView result={latest.data} onRetake={() => setRetaking(true)} />
        ) : (
          <QuestionnaireLoader onDone={() => setRetaking(false)} />
        )}
      </div>
    </Container>
  );
}

function QuestionnaireLoader({ onDone }: { onDone: () => void }) {
  const items = usePersonalityItems();
  if (items.isPending) return <Skeleton className="h-96" />;
  if (items.isError) {
    return (
      <EmptyState
        title="Couldn't load the statements"
        description="Check your connection and try again."
        action={<Button variant="secondary" onClick={() => items.refetch()}>Try again</Button>}
      />
    );
  }
  return <Questionnaire items={items.data} onDone={onDone} />;
}

function Questionnaire({ items, onDone }: { items: PersonalityItem[]; onDone: () => void }) {
  const submit = useSubmitPersonality();
  const [page, setPage] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [showMissing, setShowMissing] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const pages = Math.ceil(items.length / PAGE_SIZE);
  const pageItems = items.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);
  const pageComplete = pageItems.every((i) => answers[i.id] !== undefined);
  const answered = Object.keys(answers).length;
  const isLast = page === pages - 1;
  const progressId = useId();

  useEffect(() => {
    if (moved.current) headingRef.current?.focus();
  }, [page]);

  function next() {
    if (!pageComplete) {
      setShowMissing(true);
      return;
    }
    setShowMissing(false);
    if (isLast) {
      submit.mutate(
        items.map((i) => ({ itemId: i.id, value: answers[i.id]! })),
        { onSuccess: onDone },
      );
      return;
    }
    moved.current = true;
    setPage((p) => p + 1);
  }

  function back() {
    setShowMissing(false);
    moved.current = true;
    setPage((p) => Math.max(0, p - 1));
  }

  return (
    <Card>
      <h2 ref={headingRef} tabIndex={-1} className="text-base font-semibold tracking-tight text-fg focus:outline-none">
        Page {page + 1} of {pages}
      </h2>
      <CardDescription>How much do you agree with each statement? There are no right or wrong answers.</CardDescription>

      <div
        role="progressbar"
        aria-labelledby={progressId}
        aria-valuemin={0}
        aria-valuemax={items.length}
        aria-valuenow={answered}
        className="mt-4 h-2 overflow-hidden rounded-full bg-surface-2"
      >
        <motion.div className="h-full rounded-full bg-accent" initial={false} animate={{ width: `${(answered / items.length) * 100}%` }} transition={{ duration: 0.3 }} />
      </div>
      <p id={progressId} className="mt-1.5 text-sm tabular-nums text-fg-muted">
        {answered} of {items.length} answered
      </p>

      <motion.ol key={page} variants={fadeUp} initial="initial" animate="animate" className="mt-6 space-y-6" start={page * PAGE_SIZE + 1}>
        {pageItems.map((item, i) => {
          const missing = showMissing && answers[item.id] === undefined;
          const n = page * PAGE_SIZE + i + 1;
          return (
            <li key={item.id}>
              <fieldset aria-describedby={missing ? `${item.id}-missing` : undefined}>
                <legend className="text-sm font-medium text-fg sm:text-base">
                  <span className="mr-1.5 tabular-nums text-fg-muted">{n}.</span>
                  {item.text}
                </legend>
                <div className="mt-2.5 grid grid-cols-5 gap-1.5 sm:gap-2">
                  {LIKERT.map((opt) => {
                    const checked = answers[item.id] === opt.value;
                    return (
                      <label
                        key={opt.value}
                        className={cn(
                          "flex min-h-14 min-w-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg border px-1 py-2 text-center transition-colors",
                          "has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-brand/20",
                          checked
                            ? "border-accent bg-accent-soft text-accent-text"
                            : missing
                              ? "border-danger bg-surface text-fg-muted hover:bg-surface-2"
                              : "border-border bg-surface text-fg-muted hover:border-border-strong hover:text-fg",
                        )}
                      >
                        <input
                          type="radio"
                          name={item.id}
                          value={opt.value}
                          checked={checked}
                          onChange={() => setAnswers((a) => ({ ...a, [item.id]: opt.value }))}
                          className="sr-only"
                        />
                        <span className="text-sm font-semibold tabular-nums" aria-hidden>
                          {opt.value}
                        </span>
                        <span className="break-words text-[11px] leading-tight sm:text-xs">{opt.label}</span>
                      </label>
                    );
                  })}
                </div>
                {missing && (
                  <p id={`${item.id}-missing`} className="mt-1.5 text-sm text-danger">
                    Choose an answer for this statement.
                  </p>
                )}
              </fieldset>
            </li>
          );
        })}
      </motion.ol>

      <div className="mt-6">
        <FormAlert message={submit.isError ? errorMessage(submit.error) : null} />
        {showMissing && !pageComplete && (
          <p role="alert" className="mb-3 text-sm text-danger">
            Answer every statement on this page to continue.
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button variant="ghost" onClick={back} disabled={page === 0} leftIcon={<ArrowLeft className="h-4 w-4" aria-hidden />}>
            Back
          </Button>
          <Button onClick={next} loading={submit.isPending} leftIcon={isLast ? <Send className="h-4 w-4" aria-hidden /> : undefined}>
            {isLast ? "See my results" : (
              <>
                Next <ArrowRight className="h-4 w-4" aria-hidden />
              </>
            )}
          </Button>
        </div>
      </div>
    </Card>
  );
}

function ResultView({ result, onRetake }: { result: PersonalityResult; onRetake: () => void }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <motion.div variants={fadeUp} initial="initial" animate="animate" className="space-y-6">
      <Card className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <Divya mood="idle" size={88} />
        <div className="min-w-0">
          <h2 ref={headingRef} tabIndex={-1} className="text-xl font-semibold tracking-tight text-fg focus:outline-none">
            Your work style
          </h2>
          <p className="mt-1 text-fg">{result.summary}</p>
          <p className="mt-1 text-sm text-fg-muted">Taken {formatDate(result.takenAt)}</p>
          <Button variant="secondary" size="sm" className="mt-4" onClick={onRetake} leftIcon={<RotateCcw className="h-4 w-4" aria-hidden />}>
            Retake
          </Button>
        </div>
      </Card>

      <ScoreBarChart
        title="Your five dimensions"
        description="0–100: how strongly your answers lean towards each tendency. Neither end is better."
        rows={result.dimensions.map((d) => ({ label: d.label, value: d.score, detail: d.band === "high" ? "high" : d.band === "low" ? "low" : "moderate" }))}
        labelHeader="Dimension"
        formatValue={(v) => String(v)}
      />

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardTitle>Strengths</CardTitle>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-fg">
            {result.strengths.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardTitle>Watch-outs</CardTitle>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-fg">
            {result.watchOuts.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </Card>
      </div>
      <Card>
        <CardTitle>Environments you may enjoy</CardTitle>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-fg">
          {result.environments.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      </Card>
    </motion.div>
  );
}
