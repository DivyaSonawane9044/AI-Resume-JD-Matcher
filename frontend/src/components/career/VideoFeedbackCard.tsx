import { Gauge, MessageSquareWarning, Sparkles, Target, Lightbulb } from "lucide-react";
import { Badge } from "../ui/Badge";
import { cn } from "../../lib/cn";
import type { VideoFeedback } from "../../types/career/videoResume";

const scoreTone = (n: number) => (n >= 8 ? "text-success" : n >= 5 ? "text-warning" : "text-danger");

function Metric({ icon: Icon, label, value, sub }: { icon: typeof Gauge; label: string; value: string; sub: string }) {
  return (
    <div className="min-w-0 rounded-lg border border-border bg-surface-2 p-3">
      <p className="flex items-center gap-1.5 text-xs font-medium text-fg-muted">
        <Icon className="h-3.5 w-3.5" aria-hidden />
        {label}
      </p>
      <p className="mt-1 text-lg font-semibold tabular-nums text-fg">{value}</p>
      <p className="mt-0.5 text-xs text-fg-muted">{sub}</p>
    </div>
  );
}

/** AI (or rule-based) feedback on a video's transcript. */
export function VideoFeedbackCard({ feedback, onUseScript }: { feedback: VideoFeedback; onUseScript?: (script: string) => void }) {
  const pace = feedback.pace;
  return (
    <section aria-label="Feedback" className="space-y-4 rounded-xl border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="flex items-center gap-2 text-sm font-semibold text-fg">
          <Sparkles className="h-4 w-4 text-accent-text" aria-hidden />
          Feedback
        </h4>
        {feedback.source === "mock" && <Badge tone="neutral">Rule-based</Badge>}
      </div>
      <p className="text-sm text-fg-muted">{feedback.summary}</p>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Metric icon={Target} label="Hook" value={`${feedback.hook.score}/10`} sub="First 10 seconds" />
        <Metric icon={Lightbulb} label="Clarity" value={`${feedback.clarity.score}/10`} sub="Structure" />
        <Metric
          icon={Gauge}
          label="Pace"
          value={pace.wordsPerMinute ? `${pace.wordsPerMinute}` : "–"}
          sub={pace.verdict === "unknown" ? "words/min" : `words/min · ${pace.verdict}`}
        />
        <Metric icon={MessageSquareWarning} label="Filler words" value={String(feedback.fillerWords.total)} sub={feedback.fillerWords.total ? "Try pausing instead" : "None found"} />
      </div>

      <dl className="space-y-3 text-sm">
        <div>
          <dt className="font-medium text-fg">
            Hook <span className={cn("tabular-nums", scoreTone(feedback.hook.score))}>{feedback.hook.score}/10</span>
          </dt>
          <dd className="text-fg-muted">{feedback.hook.comment}</dd>
        </div>
        <div>
          <dt className="font-medium text-fg">
            Clarity <span className={cn("tabular-nums", scoreTone(feedback.clarity.score))}>{feedback.clarity.score}/10</span>
          </dt>
          <dd className="text-fg-muted">{feedback.clarity.comment}</dd>
        </div>
        <div>
          <dt className="font-medium text-fg">Pace</dt>
          <dd className="text-fg-muted">{pace.comment}</dd>
        </div>
        {feedback.fillerWords.counts.length > 0 && (
          <div>
            <dt className="font-medium text-fg">Fillers heard</dt>
            <dd className="mt-1 flex flex-wrap gap-1.5">
              {feedback.fillerWords.counts.map((c) => (
                <Badge key={c.word} tone="warning">
                  “{c.word}” × {c.count}
                </Badge>
              ))}
            </dd>
          </div>
        )}
      </dl>

      <div>
        <h5 className="text-sm font-medium text-fg">Confidence tips</h5>
        <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-fg-muted">
          {feedback.confidenceTips.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </div>

      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h5 className="text-sm font-medium text-fg">Suggested 60-second script</h5>
          {onUseScript && (
            <button type="button" onClick={() => onUseScript(feedback.suggestedScript)} className="text-sm font-medium text-accent-text underline-offset-2 hover:underline">
              Use in teleprompter
            </button>
          )}
        </div>
        <p className="mt-1.5 whitespace-pre-line rounded-lg bg-surface-2 p-3 text-sm text-fg">{feedback.suggestedScript}</p>
        <p className="mt-1 text-xs text-fg-subtle">Built only from your profile. Edit your profile to change what it says.</p>
      </div>
    </section>
  );
}
