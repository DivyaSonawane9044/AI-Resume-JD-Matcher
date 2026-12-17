import { useEffect, useState } from "react";
import { Link } from "react-router";
import { motion } from "framer-motion";
import { Eraser, FilePlus, FolderOpen, Play, Save, Sparkles, Swords, Trash2 } from "lucide-react";
import { Container, PageHeader } from "../../components/layout/PageHeader";
import { Card, CardDescription, CardTitle } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Skeleton } from "../../components/ui/Skeleton";
import { buttonClasses } from "../../components/ui/buttonStyles";
import { Divya } from "../../components/divya/Divya";
import { CodeEditor } from "../../components/career/code/CodeEditor";
import { CodeFeedbackCard } from "../../components/career/code/CodeFeedbackCard";
import { ConsoleOutput, type ConsoleEntry } from "../../components/career/code/ConsoleOutput";
import { useCodeFeedback, useCreateSnippet, useDeleteSnippet, useSnippets, useUpdateSnippet } from "../../hooks/career/useCode";
import { useToast } from "../../hooks/useToast";
import { runScript, SANDBOX_TIMEOUT_MS } from "../../lib/career/sandbox";
import { cn } from "../../lib/cn";
import { errorMessage } from "../../lib/errors";
import { fadeUp, staggerContainer } from "../../lib/motion";
import { formatDate } from "../../lib/score";
import { CODE_LIMITS, type CodeSnippet } from "../../types/career/code";

const SAMPLE = `// Welcome to Code Lab: a JavaScript playground.
// Your code runs in an isolated sandbox in your browser (3-second limit).

function fizzBuzz(n) {
  const out = [];
  for (let i = 1; i <= n; i++) {
    out.push(i % 15 === 0 ? "FizzBuzz" : i % 3 === 0 ? "Fizz" : i % 5 === 0 ? "Buzz" : i);
  }
  return out;
}

console.log(fizzBuzz(15));
console.warn("Warnings show up in yellow");
console.log({ nested: { map: new Map([["a", 1]]), set: new Set([1, 2]) } });
`;

const DRAFT_KEY = "codelab:draft";
type Draft = { id: string | null; title: string; code: string };

function readDraft(): Draft {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (raw) {
      const d = JSON.parse(raw) as Partial<Draft>;
      if (typeof d.code === "string") return { id: typeof d.id === "string" ? d.id : null, title: typeof d.title === "string" ? d.title : "", code: d.code };
    }
  } catch {
    /* ignore a corrupt draft */
  }
  return { id: null, title: "", code: SAMPLE };
}

export default function CodeLab() {
  const [draft, setDraft] = useState<Draft>(readDraft);
  const [saved, setSaved] = useState<{ title: string; code: string } | null>(null);
  const [entries, setEntries] = useState<ConsoleEntry[]>([]);
  const [running, setRunning] = useState(false);
  const [errorLine, setErrorLine] = useState<number | null>(null);
  const snippets = useSnippets();
  const create = useCreateSnippet();
  const update = useUpdateSnippet();
  const remove = useDeleteSnippet();
  const feedback = useCodeFeedback();
  const toast = useToast();

  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
      } catch {
        /* storage blocked */
      }
    }, 400);
    return () => window.clearTimeout(t);
  }, [draft]);

  // When the open snippet's saved copy arrives (first load), remember it to show "unsaved changes".
  const openSnippet = draft.id ? snippets.data?.snippets.find((s) => s.id === draft.id) : undefined;
  const baseline = saved ?? (openSnippet ? { title: openSnippet.title, code: openSnippet.code } : null);
  const dirty = draft.id ? !!baseline && (baseline.code !== draft.code || baseline.title !== draft.title.trim()) : draft.code !== SAMPLE && draft.code.trim() !== "";

  async function run() {
    if (running) return;
    setRunning(true);
    setErrorLine(null);
    const live: ConsoleEntry[] = [];
    setEntries([{ level: "system", text: "Running…" }]);
    const result = await runScript(draft.code, (line) => {
      live.push(line);
      setEntries([...live]);
    });
    const out: ConsoleEntry[] = [...result.console];
    for (const e of result.errors) out.push({ level: "uncaught", text: e.message, line: e.line });
    if (result.timedOut) out.push({ level: "uncaught", text: `Stopped after ${SANDBOX_TIMEOUT_MS / 1000} seconds: look for an infinite loop or a timer that never stops.`, line: null });
    out.push({ level: "system", text: `Finished in ${Math.round(result.durationMs)} ms.` });
    setEntries(out);
    setErrorLine(result.errors.find((e) => e.line)?.line ?? null);
    setRunning(false);
  }

  async function save() {
    const title = draft.title.trim() || `Snippet ${formatDate(new Date().toISOString(), { day: "numeric", month: "short" })}`;
    try {
      const snippet = draft.id ? await update.mutateAsync({ id: draft.id, title, code: draft.code }) : await create.mutateAsync({ title, code: draft.code });
      setDraft({ id: snippet.id, title: snippet.title, code: snippet.code });
      setSaved({ title: snippet.title, code: snippet.code });
      toast("Snippet saved.");
    } catch (err) {
      toast(errorMessage(err) ?? "Couldn't save the snippet.", "error");
    }
  }

  function open(s: CodeSnippet) {
    if (dirty && !window.confirm("Open this snippet? Your unsaved changes will be lost.")) return;
    setDraft({ id: s.id, title: s.title, code: s.code });
    setSaved({ title: s.title, code: s.code });
    setEntries([]);
    setErrorLine(null);
    feedback.reset();
  }

  function newSnippet() {
    if (dirty && !window.confirm("Start a new snippet? Your unsaved changes will be lost.")) return;
    setDraft({ id: null, title: "", code: "" });
    setSaved(null);
    setEntries([]);
    setErrorLine(null);
    feedback.reset();
  }

  async function del(s: CodeSnippet) {
    if (!window.confirm(`Delete "${s.title}"? This can't be undone.`)) return;
    try {
      await remove.mutateAsync(s.id);
      if (draft.id === s.id) {
        setDraft((d) => ({ ...d, id: null }));
        setSaved(null);
      }
      toast("Snippet deleted.");
    } catch (err) {
      toast(errorMessage(err) ?? "Couldn't delete the snippet.", "error");
    }
  }

  const list = snippets.data?.snippets ?? [];
  const limit = snippets.data?.limit ?? CODE_LIMITS.snippets;

  return (
    <Container>
      <PageHeader
        title="Code Lab"
        description="A JavaScript playground with a real console. Try an idea, save it as a snippet, or ask for an explanation."
        actions={
          <Link to="/code" className={buttonClasses({ variant: "secondary" })}>
            <Swords className="h-4 w-4" aria-hidden />
            Code Quest
          </Link>
        }
      />

      <motion.div variants={staggerContainer(0.06)} initial="initial" animate="animate" className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <motion.div variants={fadeUp} className="min-w-0 space-y-4">
          <Card className="p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <Input
                label="Snippet name"
                value={draft.title}
                onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                maxLength={CODE_LIMITS.snippetTitle}
                placeholder="Untitled snippet"
                className="min-w-0 flex-1"
              />
              <p className="text-xs text-fg-muted sm:pb-3" aria-live="polite">
                {draft.id ? (dirty ? "Unsaved changes" : "Saved") : "Not saved yet"}
              </p>
            </div>
            <CodeEditor
              className="mt-4"
              label="JavaScript playground editor"
              value={draft.code}
              onChange={(code) => setDraft((d) => ({ ...d, code }))}
              onRun={() => void run()}
              errorLine={errorLine}
              maxLength={CODE_LIMITS.code}
              heightClass="h-80 sm:h-[26rem]"
            />
            <div className="mt-3 flex flex-wrap gap-2">
              <Button onClick={() => void run()} loading={running} leftIcon={<Play className="h-4 w-4" aria-hidden />}>
                Run
              </Button>
              <Button variant="secondary" onClick={() => void save()} loading={create.isPending || update.isPending} leftIcon={<Save className="h-4 w-4" aria-hidden />}>
                {draft.id ? "Save" : "Save snippet"}
              </Button>
              <Button variant="secondary" onClick={newSnippet} leftIcon={<FilePlus className="h-4 w-4" aria-hidden />}>
                New
              </Button>
              <Button
                variant="ghost"
                onClick={() => feedback.mutate({ mode: "explain", code: draft.code })}
                loading={feedback.isPending}
                disabled={!draft.code.trim()}
                leftIcon={<Sparkles className="h-4 w-4" aria-hidden />}
              >
                Explain my code
              </Button>
            </div>
          </Card>

          <div className="relative">
            <ConsoleOutput entries={entries} />
            {entries.length > 0 && !running && (
              <Button variant="ghost" size="sm" className="absolute right-1 top-0.5 h-7" onClick={() => setEntries([])} leftIcon={<Eraser className="h-3.5 w-3.5" aria-hidden />}>
                Clear
              </Button>
            )}
          </div>

          {feedback.isError && (
            <p role="alert" className="text-sm text-danger">
              {errorMessage(feedback.error)}
            </p>
          )}
          {feedback.data && <CodeFeedbackCard title="What this code does" response={feedback.data} />}
        </motion.div>

        <motion.aside variants={fadeUp} aria-labelledby="lab-snippets" className="min-w-0">
          <Card className="p-4 sm:p-5">
            <CardTitle id="lab-snippets">My snippets</CardTitle>
            <CardDescription>
              {list.length} of {limit} saved
            </CardDescription>
            <div className="mt-4">
              {snippets.isPending ? (
                <div className="space-y-2" aria-busy="true">
                  <Skeleton className="h-12" />
                  <Skeleton className="h-12" />
                </div>
              ) : snippets.isError ? (
                <p role="alert" className="text-sm text-danger">
                  {errorMessage(snippets.error)}
                </p>
              ) : list.length ? (
                <ul className="max-h-[28rem] space-y-1.5 overflow-y-auto">
                  {list.map((s) => (
                    <li key={s.id} className={cn("flex items-center gap-1 rounded-lg border px-2 py-1.5", s.id === draft.id ? "border-brand bg-accent-soft" : "border-border")}>
                      <button
                        type="button"
                        onClick={() => open(s)}
                        className="min-w-0 flex-1 rounded px-1 text-left"
                        aria-current={s.id === draft.id ? "true" : undefined}
                      >
                        <span className="flex items-center gap-1.5 truncate text-sm font-medium text-fg">
                          <FolderOpen className="h-3.5 w-3.5 shrink-0 text-fg-muted" aria-hidden />
                          <span className="truncate">{s.title}</span>
                        </span>
                        <span className="block text-xs text-fg-muted">Edited {formatDate(s.updatedAt, { day: "numeric", month: "short" })}</span>
                      </button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label={`Delete ${s.title}`} onClick={() => void del(s)}>
                        <Trash2 className="h-4 w-4" aria-hidden />
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="flex items-start gap-2">
                  <Divya mood="waving" size={40} decorative />
                  <p className="text-sm text-fg-muted">No snippets yet. Save one and it'll be here next time.</p>
                </div>
              )}
            </div>
          </Card>
        </motion.aside>
      </motion.div>
    </Container>
  );
}
