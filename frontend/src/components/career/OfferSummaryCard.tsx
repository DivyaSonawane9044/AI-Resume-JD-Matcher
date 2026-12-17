import { CircleCheck, CircleMinus, MessageCircleQuestion } from "lucide-react";
import { Card, CardTitle } from "../ui/Card";
import { CopyButton } from "./CopyBlock";
import { DemoDataBadge } from "../analysis/DemoDataBadge";
import type { MockReason } from "../../types/api";
import type { OfferSummary } from "../../types/career/writing";

/** AI-written verdict, pros/cons per offer and questions to ask HR. */
export function OfferSummaryCard({ summary, mockReason }: { summary: OfferSummary; mockReason?: MockReason | null }) {
  return (
    <Card>
      <div className="flex flex-wrap items-center gap-2">
        <CardTitle>Divya's take</CardTitle>
        {mockReason !== undefined && <DemoDataBadge reason={mockReason} />}
      </div>
      <p className="mt-3 text-fg">{summary.verdict}</p>

      <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {summary.prosCons.map((pc, i) => (
          <div key={`${pc.company}-${i}`} className="rounded-lg border border-border p-4">
            <h3 className="font-semibold text-fg">{pc.company}</h3>
            <p className="mt-3 text-xs font-medium uppercase tracking-wide text-success">Pros</p>
            <ul className="mt-1.5 space-y-1.5 text-sm text-fg">
              {pc.pros.map((p) => (
                <li key={p} className="flex gap-2">
                  <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs font-medium uppercase tracking-wide text-warning">Cons</p>
            <ul className="mt-1.5 space-y-1.5 text-sm text-fg">
              {pc.cons.map((c) => (
                <li key={c} className="flex gap-2">
                  <CircleMinus className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {summary.questionsToAskHR.length > 0 && (
        <div className="mt-6">
          <div className="flex items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 font-semibold text-fg">
              <MessageCircleQuestion className="h-4 w-4 text-accent-text" aria-hidden /> Questions to ask HR
            </h3>
            <CopyButton text={summary.questionsToAskHR.map((q) => `• ${q}`).join("\n")} srLabel="Copy questions for HR" toastMessage="Questions copied to clipboard" />
          </div>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-fg">
            {summary.questionsToAskHR.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ol>
        </div>
      )}
    </Card>
  );
}
