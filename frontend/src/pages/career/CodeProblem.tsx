import { useEffect, useId, useState } from "react";
import { Link, useParams } from "react-router";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, CheckCircle2, Lightbulb, Play, RotateCcw, Send, Sparkles } from "lucide-react";
import { Container } from "../../components/layout/PageHeader";
import { Card, CardTitle } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { Skeleton } from "../../components/ui/Skeleton";
import { buttonClasses } from "../../components/ui/buttonStyles";
import { Divya } from "../../components/divya/Divya";
import { Celebration } from "../../components/career/Celebration";
import { CodeEditor } from "../../components/career/code/CodeEditor";
import { CodeFeedbackCard } from "../../components/career/code/CodeFeedbackCard";
import { ConsoleOutput, type ConsoleEntry } from "../../components/career/code/ConsoleOutput";
import { DifficultyBadge } from "../../components/career/code/DifficultyBadge";
import { StatementText } from "../../components/career/code/StatementText";
import { TestResultsTable } from "../../components/career/code/TestResultsTable";
import { fetchProblemTests, useCodeFeedback, useProblem, useRecordSubmission } from "../../hooks/career/useCode";
import { useToast } from "../../hooks/useToast";
import { ApiError } from "../../lib/api";
import { formatArgs, formatValue } from "../../lib/career/codeCompare";
import { runTests, SANDBOX_TIMEOUT_MS, type TestRun } from "../../lib/career/sandbox";
import { errorMessage } from "../../lib/errors";
import { fadeUp, staggerContainer } from "../../lib/motion";
import { CODE_LIMITS, TAG_LABELS, type ProblemDetail } from "../../types/career/code";

export default function CodeProblem() {
  const { slug = "" } = useParams();
  const problem = useProblem(slug);

  if (problem.isPending) {
    return (
      <Container>
        <div className="grid gap-6 lg:grid-cols-2" aria-busy="true">
          <Skeleton className="h-[28rem]" />
          <Skeleton className="h-[28rem]" />
        </div>
      </Container>
    );
  }
  if (problem.isError) {
    const missing = problem.error instanceof ApiError && problem.error.status === 404;
    return (
      <Container>
        <EmptyState
          illustration={<Divya mood="encouraging" size={80} />}
          title={missing ? "Problem not found" : "Couldn't load this problem"}
          description={missing ? "It may have been renamed. Pick another one from the list." : (errorMessage(problem.error) ?? undefined)}
          action={
            <Link to="/code" className={buttonClasses({ variant: "secondary" })}>
              All problems
            </Link>
          }
        />
      </Container>
    );
  }
  return <Workspace key={problem.data.slug} problem={problem.data} />;
}

type RunState = { kind: "run" | "submit"; result: TestRun; firstSolve?: boolean };

const draftKey = (slug: string) => `codequest:draft:${slug}`;

function readDraft(slug: string): string | null {
  try {
    return localStorage.getItem(draftKey(slug));
  } catch {
    return null;
  }
}

function Workspace({ problem }: { problem: ProblemDetail }) {
  const [code, setCode] = useState(() => readDraft(problem.slug) ?? problem.starterCode);
  const [busy, setBusy] = useState<null | "run" | "submit">(null);
  const [run, setRun] = useState<RunState | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [burst, setBurst] = useState(0);
  const record = useRecordSubmission();
  const feedback = useCodeFeedback();
  const toast = useToast();
  const hintId = useId();

  // Keep a local draft per problem, so a refresh never loses work.
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        if (code === problem.starterCode) localStorage.removeItem(draftKey(problem.slug));
        else localStorage.setItem(draftKey(problem.slug), code);
      } catch {
        /* storage full or blocked: drafts are a nicety */
      }
    }, 400);
    return () => window.clearTimeout(t);
  }, [code, problem.slug, problem.starterCode]);

  async function execute(kind: "run" | "submit") {
    if (busy) return;
    if (!code.trim()) return toast("Write some code first.", "error");
    setBusy(kind);
    try {
      if (kind === "run") {
        setRun({ kind, result: await runTests(code, problem.functionName, problem.examples) });
      } else {
        const { tests } = await fetchProblemTests(problem.slug);
        const result = await runTests(code, problem.functionName, tests);
        setRun({ kind, result });
        const saved = await record.mutateAsync({ slug: problem.slug, code, passed: result.passed, total: result.total });
        setRun({ kind, result, firstSolve: saved.firstSolve });
        if (saved.accepted) setBurst((b) => b + 1);
      }
    } catch (err) {
      toast(errorMessage(err) ?? "Couldn't run the tests. Please try again.", "error");
    } finally {
      setBusy(null);
    }
  }

  function reset() {
    if (code !== problem.starterCode && !window.confirm("Replace your code with the starter code?")) return;
    setCode(problem.starterCode);
    setRun(null);
  }

  const result = run?.result;
  const errorLine = result?.error?.line ?? result?.outcomes.find((o) => o.line)?.line ?? null;
  const allPassed = !!result && result.total > 0 && result.passed === result.total;

  return (
    <Container className="py-6 sm:py-10">
      <Link to="/code" className="mb-4 inline-flex items-center gap-1.5 rounded text-sm font-medium text-accent-text hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden />
        All problems
      </Link>

      <motion.div variants={staggerContainer(0.06)} initial="initial" animate="animate" className="grid gap-6 lg:grid-cols-2">
        {/* Statement */}
        <motion.div variants={fadeUp} className="min-w-0">
          <Card className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <DifficultyBadge difficulty={problem.difficulty} />
              {problem.solved && (
                <Badge tone="success">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                  Solved
                </Badge>
              )}
            </div>
            <h1 className="mt-3 text-xl font-semibold tracking-tight text-fg sm:text-2xl">
              <span className="mr-2 tabular-nums text-fg-muted">{problem.id}.</span>
              {problem.title}
            </h1>
            <p className="mt-1 text-xs text-fg-muted">{problem.tags.map((t) => TAG_LABELS[t]).join(" · ")}</p>

            <div className="mt-5">
              <StatementText text={problem.statement} />
            </div>

            <h2 className="mt-6 text-sm font-semibold text-fg">Function</h2>
            <pre className="mt-2 overflow-x-auto rounded-lg bg-surface-2 p-3 font-mono text-xs text-fg sm:text-sm">{problem.signature}</pre>

            <h2 className="mt-6 text-sm font-semibold text-fg">Examples</h2>
            <ol className="mt-2 space-y-3">
              {problem.examples.map((ex, i) => (
                <li key={i} className="rounded-lg border border-border p-3 text-sm">
                  <p className="text-xs font-medium text-fg-muted">Example {i + 1}</p>
                  <dl className="mt-1 space-y-1 font-mono text-xs sm:text-sm">
                    <div className="flex min-w-0 gap-2">
                      <dt className="shrink-0 font-sans text-fg-muted">Input</dt>
                      <dd className="min-w-0 text-fg [overflow-wrap:anywhere]">
                        {problem.functionName}({formatArgs(ex.args)})
                      </dd>
                    </div>
                    <div className="flex min-w-0 gap-2">
                      <dt className="shrink-0 font-sans text-fg-muted">Output</dt>
                      <dd className="min-w-0 text-fg [overflow-wrap:anywhere]">{formatValue(ex.expected)}</dd>
                    </div>
                  </dl>
                  {ex.explanation && <p className="mt-1.5 text-fg-muted">{ex.explanation}</p>}
                </li>
              ))}
            </ol>
            <p className="mt-3 text-xs text-fg-muted">
              Submit also runs {problem.hiddenTestCount} hidden tests ({problem.testCount} in total).
            </p>

            <div className="mt-5 border-t border-border pt-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowHint((s) => !s)}
                aria-expanded={showHint}
                aria-controls={hintId}
                leftIcon={<Lightbulb className="h-4 w-4" aria-hidden />}
              >
                {showHint ? "Hide hint" : "Show hint"}
              </Button>
              <AnimatePresence initial={false}>
                {showHint && (
                  <motion.p
                    id={hintId}
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    <span className="mt-2 block rounded-lg bg-accent-soft px-3 py-2.5 text-sm text-fg">{problem.hint}</span>
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
          </Card>
        </motion.div>

        {/* Editor + results */}
        <motion.div variants={fadeUp} className="min-w-0 space-y-4">
          <Card className="p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <CardTitle>Your solution</CardTitle>
              <Button variant="ghost" size="sm" onClick={reset} leftIcon={<RotateCcw className="h-4 w-4" aria-hidden />}>
                Reset
              </Button>
            </div>
            <CodeEditor
              label={`Code editor for ${problem.title}`}
              value={code}
              onChange={setCode}
              onRun={() => void execute("run")}
              errorLine={errorLine}
              maxLength={CODE_LIMITS.code}
              heightClass="h-80 sm:h-96"
            />
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => void execute("run")} loading={busy === "run"} disabled={!!busy} leftIcon={<Play className="h-4 w-4" aria-hidden />}>
                Run examples
              </Button>
              <Button onClick={() => void execute("submit")} loading={busy === "submit"} disabled={!!busy} leftIcon={<Send className="h-4 w-4" aria-hidden />}>
                Submit
              </Button>
              <Button
                variant="ghost"
                onClick={() => feedback.mutate({ mode: "review", code, slug: problem.slug })}
                loading={feedback.isPending}
                disabled={!code.trim()}
                leftIcon={<Sparkles className="h-4 w-4" aria-hidden />}
              >
                Review my solution
              </Button>
            </div>
            <p className="mt-2 text-xs text-fg-muted">Runs in an isolated sandbox in your browser and stops after {SANDBOX_TIMEOUT_MS / 1000} seconds.</p>
          </Card>

          {feedback.isError && (
            <p role="alert" className="text-sm text-danger">
              {errorMessage(feedback.error)}
            </p>
          )}
          {feedback.data && <CodeFeedbackCard title="Solution review" response={feedback.data} />}

          <div className="space-y-4">
            <div aria-live="polite" className="sr-only">
              {result && !busy ? `${result.passed} of ${result.total} tests passed.` : ""}
            </div>
            {result && <Results run={run!} allPassed={allPassed} burst={burst} />}
          </div>
        </motion.div>
      </motion.div>
    </Container>
  );
}

function Results({ run, allPassed, burst }: { run: RunState; allPassed: boolean; burst: number }) {
  const { result, kind } = run;
  const consoleEntries: ConsoleEntry[] = result.console.map((l) => ({ ...l, text: l.test >= 0 ? `[test ${l.test + 1}] ${l.text}` : l.text }));
  const celebrate = kind === "submit" && allPassed;

  return (
    <>
      <Card className="relative p-5">
        {celebrate && <Celebration burstKey={burst} />}
        <div className="flex items-center gap-3">
          <Divya mood={allPassed ? "happy" : result.passed > 0 ? "encouraging" : "thinking"} size={56} decorative />
          <div className="min-w-0">
            <p className="text-base font-semibold text-fg">
              {celebrate
                ? `All ${result.total} tests passed!`
                : `${result.passed} of ${result.total} ${kind === "run" ? "examples" : "tests"} passed`}
            </p>
            <p className="text-sm text-fg-muted">
              {celebrate
                ? run.firstSolve
                  ? "First solve. Brilliant work. Try a harder one next?"
                  : "Solved again. Can you make it faster?"
                : kind === "run" && allPassed
                  ? "The examples pass. Submit to run the hidden tests too."
                  : result.timedOut
                    ? `Stopped after ${SANDBOX_TIMEOUT_MS / 1000} seconds. Look for an infinite loop or a very slow approach.`
                    : "Compare your output with the expected value below."}
            </p>
          </div>
        </div>
        {result.error && (
          <p role="alert" className="mt-4 rounded-lg bg-danger-soft px-3 py-2 font-mono text-xs text-danger [overflow-wrap:anywhere] sm:text-sm">
            {result.error.message}
            {result.error.line ? ` (line ${result.error.line})` : ""}
          </p>
        )}
      </Card>
      <TestResultsTable outcomes={result.outcomes} caption={kind === "run" ? "Example results" : "Results for every test"} />
      {consoleEntries.length > 0 && <ConsoleOutput entries={consoleEntries} />}
    </>
  );
}
