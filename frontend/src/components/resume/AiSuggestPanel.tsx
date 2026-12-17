import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Check, Pencil, RotateCw, Sparkles, X } from "lucide-react";
import { Button } from "../ui/Button";
import { Skeleton } from "../ui/Skeleton";
import { fieldClasses } from "../ui/Input";
import { DemoDataBadge } from "../analysis/DemoDataBadge";
import { Modal } from "./Modal";
import { cn } from "../../lib/cn";
import type { SuggestRequest, SuggestResponse, Suggestion } from "../../types/resume";

const TITLES: Record<SuggestRequest["section"], string> = {
  summary: "Summary suggestions",
  experience: "Bullet suggestions",
  project: "Project suggestions",
  achievement: "Achievement suggestions",
  skills: "Skills you mention but haven't listed",
};

/**
 * Suggestions to Accept / Edit / Dismiss. Nothing is applied until accepted. Lines with numbers or
 * skills that aren't in the resume or profile are flagged for review.
 */
export function AiSuggestPanel({
  request,
  data,
  isPending,
  error,
  onRetry,
  onAccept,
  onClose,
}: {
  request: SuggestRequest;
  data?: SuggestResponse;
  isPending: boolean;
  error?: string | null;
  onRetry: () => void;
  onAccept: (s: Suggestion, text: string) => void;
  onClose: () => void;
}) {
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [accepted, setAccepted] = useState<Set<string>>(new Set());
  const visible = (data?.suggestions ?? []).filter((s) => !dismissed.has(s.id));

  return (
    <Modal title={TITLES[request.section]} description="Built only from your resume and profile. Fill in any [placeholders] with real numbers, or remove them." onClose={onClose} wide>
      {data?.source === "mock" && (
        <div className="mb-4">
          <DemoDataBadge reason={data.mockReason ?? null} />
        </div>
      )}
      {isPending ? (
        <div aria-busy="true" aria-label="Writing suggestions" className="space-y-3">
          <p className="flex items-center gap-2 text-sm text-fg-muted">
            <Sparkles className="h-4 w-4 animate-pulse text-brand" aria-hidden /> Writing suggestions…
          </p>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
      ) : error ? (
        <div role="alert" className="rounded-lg bg-danger-soft p-4 text-sm text-danger">
          <p>{error}</p>
          <Button className="mt-3" size="sm" variant="secondary" leftIcon={<RotateCw className="h-4 w-4" aria-hidden />} onClick={onRetry}>
            Try again
          </Button>
        </div>
      ) : !visible.length ? (
        <p className="rounded-lg bg-surface-2 p-4 text-sm text-fg-muted">
          {data?.suggestions.length ? "All suggestions handled." : request.section === "skills" ? "Every skill your resume and profile mention is already listed." : "No suggestions this time."}
        </p>
      ) : (
        <ul className="space-y-3">
          <AnimatePresence initial={false}>
            {visible.map((s) => (
              <motion.li key={s.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }}>
                <SuggestionCard
                  s={s}
                  accepted={accepted.has(s.id)}
                  onAccept={(text) => {
                    onAccept(s, text);
                    setAccepted((a) => new Set(a).add(s.id));
                  }}
                  onDismiss={() => setDismissed((d) => new Set(d).add(s.id))}
                />
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
      <div className="mt-5 flex justify-end">
        <Button variant="secondary" onClick={onClose}>
          Done
        </Button>
      </div>
    </Modal>
  );
}

function SuggestionCard({ s, accepted, onAccept, onDismiss }: { s: Suggestion; accepted: boolean; onAccept: (text: string) => void; onDismiss: () => void }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(s.text);
  return (
    <div className={cn("rounded-card border bg-surface p-4", s.needsReview ? "border-warning/50" : "border-border", accepted && "border-success/50 bg-success-soft/40")}>
      {s.original && <p className="mb-2 text-xs text-fg-subtle line-through decoration-fg-subtle/60">{s.original}</p>}
      {editing ? (
        <>
          <label className="sr-only" htmlFor={`sugg-${s.id}`}>
            Edit suggestion
          </label>
          <textarea id={`sugg-${s.id}`} className={cn(fieldClasses, "border-border")} rows={3} value={text} maxLength={1500} onChange={(e) => setText(e.target.value)} />
        </>
      ) : (
        <p className="text-sm text-fg">{text}</p>
      )}
      {s.needsReview && (
        <div className="mt-2 flex gap-2 rounded-lg bg-warning-soft px-3 py-2 text-xs text-warning">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          <div>
            <p className="font-medium">Check before using</p>
            {s.reviewNotes.map((n) => (
              <p key={n}>{n}</p>
            ))}
          </div>
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {accepted ? (
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-success">
            <Check className="h-4 w-4" aria-hidden /> Added to your resume
          </span>
        ) : (
          <>
            <Button size="sm" leftIcon={<Check className="h-4 w-4" aria-hidden />} onClick={() => onAccept(text)} disabled={!text.trim()}>
              {s.original ? "Replace" : "Accept"}
            </Button>
            <Button size="sm" variant="secondary" leftIcon={<Pencil className="h-4 w-4" aria-hidden />} onClick={() => setEditing((e) => !e)} aria-pressed={editing}>
              {editing ? "Done editing" : "Edit"}
            </Button>
            <Button size="sm" variant="ghost" leftIcon={<X className="h-4 w-4" aria-hidden />} onClick={onDismiss}>
              Dismiss
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
