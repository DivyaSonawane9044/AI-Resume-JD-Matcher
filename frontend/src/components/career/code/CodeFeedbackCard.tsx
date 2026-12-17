import { Gauge, Lightbulb } from "lucide-react";
import { Card, CardTitle } from "../../ui/Card";
import { DemoDataBadge } from "../../analysis/DemoDataBadge";
import type { AiResponse } from "../../../types/career/writing";
import type { CodeFeedback } from "../../../types/career/code";

/** Result of "Explain my code" / "Review my solution". */
export function CodeFeedbackCard({ title, response }: { title: string; response: AiResponse<CodeFeedback> }) {
  const f = response.result;
  return (
    <Card className="p-5" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle>{title}</CardTitle>
        {response.source === "mock" && <DemoDataBadge reason={response.mockReason} />}
      </div>
      <p className="mt-2 text-sm text-fg">{f.summary}</p>
      <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <div className="flex items-center gap-1.5">
          <Gauge className="h-4 w-4 text-fg-muted" aria-hidden />
          <dt className="text-fg-muted">Time</dt>
          <dd className="font-mono font-medium text-fg">{f.timeComplexity}</dd>
        </div>
        <div className="flex items-center gap-1.5">
          <dt className="text-fg-muted">Space</dt>
          <dd className="font-mono font-medium text-fg">{f.spaceComplexity}</dd>
        </div>
      </dl>
      {f.tips.length > 0 && (
        <ul className="mt-3 space-y-2 text-sm text-fg">
          {f.tips.map((t) => (
            <li key={t} className="flex gap-2">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent-text" aria-hidden />
              <span>{t}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
