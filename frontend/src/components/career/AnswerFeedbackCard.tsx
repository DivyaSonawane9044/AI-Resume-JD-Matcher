import { forwardRef } from "react";
import { CheckCircle2, CircleDashed, Lightbulb, ThumbsUp, Wrench } from "lucide-react";
import { Badge } from "../ui/Badge";
import { Card } from "../ui/Card";
import { DemoDataBadge } from "../analysis/DemoDataBadge";
import { feedbackTone } from "../../lib/career/interview";
import { cn } from "../../lib/cn";
import type { InterviewAnswer, StarCheck } from "../../types/career/interview";

const STAR_LABELS: { key: keyof StarCheck; label: string }[] = [
  { key: "situation", label: "Situation" },
  { key: "task", label: "Task" },
  { key: "action", label: "Action" },
  { key: "result", label: "Result" },
];

function List({ title, icon, items, tone }: { title: string; icon: React.ReactNode; items: string[]; tone: string }) {
  if (!items.length) return null;
  return (
    <div>
      <h4 className={cn("flex items-center gap-1.5 text-sm font-semibold", tone)}>
        {icon}
        {title}
      </h4>
      <ul className="mt-2 space-y-1.5 text-sm text-fg">
        {items.map((s) => (
          <li key={s} className="flex gap-2">
            <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-border-strong" />
            <span>{s}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Divya's feedback on one answer: score, STAR checklist (behavioural only), strengths, fixes, model answer. */
export const AnswerFeedbackCard = forwardRef<HTMLHeadingElement, { answer: InterviewAnswer; headingId: string }>(
  function AnswerFeedbackCard({ answer, headingId }, ref) {
    const f = answer.feedback;
    const tone = feedbackTone(f.score);
    return (
      <Card className="p-5 sm:p-6" aria-labelledby={headingId}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 id={headingId} ref={ref} tabIndex={-1} className="text-base font-semibold text-fg focus:outline-none">
            Feedback
          </h3>
          <div className="flex items-center gap-2">
            {answer.source === "mock" && <DemoDataBadge reason={answer.mockReason} />}
            <Badge tone={tone} className="text-sm tabular-nums">
              {f.score}/10<span className="sr-only"> score</span>
            </Badge>
          </div>
        </div>

        {f.star && (
          <div className="mt-4">
            <p className="text-sm font-medium text-fg-muted">STAR structure</p>
            <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="STAR checklist">
              {STAR_LABELS.map(({ key, label }) => {
                const ok = f.star![key];
                return (
                  <li
                    key={key}
                    className={cn(
                      "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm",
                      ok ? "bg-success-soft text-success" : "bg-surface-2 text-fg-muted",
                    )}
                  >
                    {ok ? <CheckCircle2 className="h-4 w-4" aria-hidden /> : <CircleDashed className="h-4 w-4" aria-hidden />}
                    {label}
                    <span className="sr-only">{ok ? ": present" : ": missing"}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <List title="What worked" icon={<ThumbsUp className="h-4 w-4" aria-hidden />} items={f.strengths} tone="text-success" />
          <List title="To improve" icon={<Wrench className="h-4 w-4" aria-hidden />} items={f.improvements} tone="text-warning" />
        </div>
        {f.missingPoints.length > 0 && (
          <div className="mt-5">
            <List title="Points you didn't cover" icon={<CircleDashed className="h-4 w-4" aria-hidden />} items={f.missingPoints} tone="text-fg-muted" />
          </div>
        )}

        {f.sampleAnswer && (
          <details className="group mt-5 rounded-lg border border-border bg-surface-2 px-4 py-3">
            <summary className="flex cursor-pointer list-none items-center gap-2 rounded text-sm font-medium text-accent-text">
              <Lightbulb className="h-4 w-4" aria-hidden /> See a model answer
            </summary>
            <p className="mt-3 whitespace-pre-line text-sm text-fg">{f.sampleAnswer}</p>
            <p className="mt-2 text-xs text-fg-muted">Fill the [brackets] with your own real examples. Never claim what you haven't done.</p>
          </details>
        )}
      </Card>
    );
  },
);
