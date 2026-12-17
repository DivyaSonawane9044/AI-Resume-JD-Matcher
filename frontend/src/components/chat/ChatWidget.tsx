import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { OPEN_DIVYA_EVENT } from "../../lib/divyaChat";
import { Link, useMatch } from "react-router";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, MessageCircle, Square, Trash2, X } from "lucide-react";
import { Divya } from "../divya/Divya";
import { Markdown } from "./Markdown";
import { Button } from "../ui/Button";
import { buttonClasses } from "../ui/buttonStyles";
import { DemoDataBadge } from "../analysis/DemoDataBadge";
import { useChat } from "../../hooks/useChat";
import { useAnalyses } from "../../hooks/useAnalyses";
import { moodForScore } from "../../lib/divya";
import { cn } from "../../lib/cn";
import { CHAT_LANGUAGES, readChatLanguage, saveChatLanguage, type ChatLanguage } from "../../lib/career/chatLanguage";
import type { AnalysisSummary } from "../../types/api";

function suggestions(a: AnalysisSummary) {
  return [
    a.score >= 75 ? "What would make my score even higher?" : "Why is my score low?",
    "Which keywords am I missing?",
    "Rewrite my weakest bullet point",
    "What are my strengths for this role?",
  ];
}

/**
 * Divya sits on the left, beside the sidebar's "Ask Divya" card. On md+ pages that have the
 * sidebar, the offset follows its width: 76px icon rail, or 256px expanded (no data-rail).
 * Pages without a sidebar (landing, auth) and phones use the plain left gutter.
 */
const BESIDE_SIDEBAR = cn(
  "transition-[left] duration-200",
  "md:[body:has(aside[aria-label=Sidebar])_&]:left-[calc(76px+1.5rem)]",
  "lg:[body:has(aside[aria-label=Sidebar]:not([data-rail]))_&]:left-[calc(256px+1.5rem)]",
);

/** Floating "Ask Divya" assistant. Talks about the analysis on screen, or the latest one elsewhere. */
export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const routeMatch = useMatch("/analysis/:id");
  const { data: analyses } = useAnalyses();
  const current = (routeMatch ? analyses?.find((a) => a.id === routeMatch.params.id) : undefined) ?? analyses?.[0];

  // Other entry points (sidebar card, dashboard) open the chat via a window event.
  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_DIVYA_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_DIVYA_EVENT, onOpen);
  }, []);

  // Escape closes and returns focus to the launcher.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        launcherRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <AnimatePresence>
        {open && (
          <ChatPanel
            key="panel"
            analysis={current}
            onClose={() => {
              setOpen(false);
              launcherRef.current?.focus();
            }}
          />
        )}
      </AnimatePresence>

      <motion.button
        ref={launcherRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="divya-chat"
        aria-label={open ? "Close chat with Divya" : "Ask Divya about your analysis"}
        className={cn(
          "group fixed bottom-5 left-5 z-50 flex items-center gap-2 rounded-full bg-accent p-1 text-accent-fg shadow-pop sm:bottom-6 sm:left-6",
          BESIDE_SIDEBAR,
          "transition-[background-color,transform] duration-150 hover:bg-accent-hover active:scale-95",
          open && "max-sm:hidden",
        )}
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 400, damping: 22, delay: 0.3 }}
      >
        <Divya size={48} decorative />
        <span className="hidden pr-3 text-sm font-medium sm:inline">{open ? "Close" : "Ask Divya"}</span>
        <span className="absolute -right-0.5 -top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-surface text-accent-text shadow-card sm:hidden" aria-hidden>
          <MessageCircle className="h-3 w-3" />
        </span>
      </motion.button>
    </>
  );
}

function ChatPanel({ analysis, onClose }: { analysis: AnalysisSummary | undefined; onClose: () => void }) {
  const [language, setLanguage] = useState<ChatLanguage>(readChatLanguage);
  const { messages, isLoading, status, error, mockReason, send, stop, clear } = useChat(analysis?.id, language);
  const [draft, setDraft] = useState("");
  const [announce, setAnnounce] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const busy = status !== "idle";
  const last = messages.at(-1);

  useEffect(() => {
    inputRef.current?.focus();
  }, [analysis?.id]);

  // Keep the newest message in view while streaming.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages.length, last?.content]);

  // Announce finished replies once (streaming text in a live region would be noisy).
  const prevStatus = useRef(status);
  useEffect(() => {
    if (prevStatus.current !== "idle" && status === "idle" && last?.role === "assistant" && last.content) {
      setAnnounce(`Divya replied: ${last.content}`);
    }
    prevStatus.current = status;
  }, [status, last]);

  function submit(e?: FormEvent) {
    e?.preventDefault();
    if (!draft.trim() || busy) return;
    void send(draft);
    setDraft("");
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  }

  const mood = busy ? "thinking" : analysis ? moodForScore(analysis.score) : "idle";
  const usingMock = mockReason ?? (messages.some((m) => m.source === "mock") ? "no_key" : null);

  return (
    <motion.div
      id="divya-chat"
      role="dialog"
      aria-labelledby={titleId}
      initial={{ opacity: 0, y: 24, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 24, scale: 0.97 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        "fixed z-50 flex flex-col overflow-hidden border border-border bg-surface shadow-pop",
        "inset-0 sm:inset-auto sm:bottom-24 sm:left-6 sm:h-[min(620px,calc(100dvh-8rem))] sm:w-[400px] sm:rounded-2xl",
        BESIDE_SIDEBAR,
      )}
    >
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-border px-4 py-3">
        <Divya mood={mood} size={44} decorative />
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="font-semibold text-fg">
            Divya
          </h2>
          <p className="truncate text-xs text-fg-muted">
            {analysis ? `About: ${analysis.jobTitle} · ${analysis.score}/100` : "Your resume assistant"}
          </p>
        </div>
        {messages.length > 0 && (
          <Button variant="ghost" size="icon" onClick={() => clear.mutate()} disabled={busy} aria-label="Clear this conversation" title="Clear conversation">
            <Trash2 className="h-4 w-4" aria-hidden />
          </Button>
        )}
        <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close chat">
          <X className="h-5 w-5" aria-hidden />
        </Button>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-4 py-4" aria-busy={busy}>
        {!analysis ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <Divya mood="idle" size={88} decorative />
            <p className="mt-4 font-medium text-fg">Run an analysis first</p>
            <p className="mt-1 max-w-64 text-sm text-fg-muted">Then I can explain your score and help you improve your resume.</p>
            <Link to="/analyze" onClick={onClose} className={buttonClasses({ size: "sm", className: "mt-5" })}>
              Start an analysis
            </Link>
          </div>
        ) : (
          <>
            <Bubble role="assistant">
              Hi! I'm Divya. I've read your analysis for <strong className="font-semibold">{analysis.jobTitle}</strong>. Ask me anything
              about your score, missing keywords, or how to improve a bullet point.
            </Bubble>
            {isLoading && <p className="text-center text-sm text-fg-muted">Loading conversation…</p>}
            {messages.map((m) => (
              <Bubble key={m.id} role={m.role}>
                {m.role === "assistant" && !m.content && m.streaming ? <TypingDots /> : m.role === "assistant" ? <Markdown text={m.content} /> : m.content}
              </Bubble>
            ))}
            {error && (
              <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
                {error}
              </p>
            )}
          </>
        )}
      </div>
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>

      {/* Suggestions + composer */}
      {analysis && (
        <div className="border-t border-border p-3">
          {usingMock && (
            <div className="mb-2 flex justify-center">
              <DemoDataBadge reason={usingMock} />
            </div>
          )}
          {!busy && (
            <div className="mb-2 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]" aria-label="Suggested questions">
              {suggestions(analysis).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void send(q)}
                  className="shrink-0 rounded-full border border-border bg-surface-2 px-3 py-1.5 text-xs font-medium text-fg-muted transition-colors hover:border-brand hover:text-fg"
                >
                  {q}
                </button>
              ))}
            </div>
          )}
          <div className="mb-2 flex items-center justify-end gap-2">
            <label htmlFor="chat-language" className="text-xs text-fg-muted">
              Reply language
            </label>
            <select
              id="chat-language"
              value={language}
              onChange={(e) => {
                const next = e.target.value as ChatLanguage;
                setLanguage(next);
                saveChatLanguage(next);
              }}
              className="h-8 rounded-lg border border-border bg-surface-2 px-2 text-xs text-fg focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/20"
            >
              {CHAT_LANGUAGES.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>
          <form onSubmit={submit} className="flex items-end gap-2">
            <label htmlFor="chat-input" className="sr-only">
              Message Divya
            </label>
            <textarea
              id="chat-input"
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={onKeyDown}
              rows={1}
              maxLength={2000}
              placeholder="Ask about your analysis…"
              className="max-h-32 min-h-10 flex-1 resize-none rounded-xl border border-border bg-surface-2 px-3.5 py-2.5 text-sm text-fg placeholder:text-fg-subtle focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/20 [field-sizing:content]"
            />
            {busy ? (
              <Button type="button" size="icon" variant="secondary" onClick={stop} aria-label="Stop generating">
                <Square className="h-4 w-4" aria-hidden />
              </Button>
            ) : (
              <Button type="submit" size="icon" disabled={!draft.trim()} aria-label="Send message">
                <ArrowUp className="h-5 w-5" aria-hidden />
              </Button>
            )}
          </form>
        </div>
      )}
    </motion.div>
  );
}

function Bubble({ role, children }: { role: "user" | "assistant"; children: React.ReactNode }) {
  const mine = role === "user";
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={cn("flex gap-2", mine ? "justify-end" : "justify-start")}
    >
      {!mine && <Divya size={28} decorative className="mt-0.5" />}
      <div
        className={cn(
          "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
          mine ? "rounded-br-md bg-accent text-accent-fg" : "rounded-bl-md bg-surface-2 text-fg",
        )}
      >
        <span className="sr-only">{mine ? "You: " : "Divya: "}</span>
        {children}
      </div>
    </motion.div>
  );
}

function TypingDots() {
  return (
    <span className="flex h-5 items-center gap-1" aria-label="Divya is typing">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="h-1.5 w-1.5 rounded-full bg-fg-muted"
          animate={{ y: [0, -4, 0], opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.15 }}
        />
      ))}
    </span>
  );
}
