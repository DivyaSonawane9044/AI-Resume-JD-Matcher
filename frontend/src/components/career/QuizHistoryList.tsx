import { Link } from "react-router";
import { ChevronRight } from "lucide-react";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { Skeleton } from "../ui/Skeleton";
import { Divya } from "../divya/Divya";
import { useQuestHistory } from "../../hooks/career/useQuests";
import { DIFFICULTY_LABELS, formatDuration, trackMeta } from "../../lib/career/quests";
import { formatDate, scoreBand } from "../../lib/score";
import type { QuizHistoryItem } from "../../types/career/quests";

function Row({ a }: { a: QuizHistoryItem }) {
  const meta = trackMeta(a.track);
  const Icon = meta.icon;
  const submitted = a.status === "submitted" && a.score !== null;
  const band = submitted ? scoreBand(a.score!) : null;
  return (
    <Link
      to={`/quests/${a.id}`}
      className="group flex items-center gap-3 rounded-card border border-border bg-surface p-4 shadow-card transition-colors hover:border-border-strong"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-2 text-sm font-semibold tabular-nums text-fg" aria-hidden>
        {submitted ? `${a.score}%` : <Icon className="h-5 w-5 text-accent-text" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="truncate font-medium text-fg group-hover:underline">{a.label}</span>
          {band ? (
            <Badge tone={band.tone}>
              {a.correct}/{a.total} correct
            </Badge>
          ) : a.status === "in_progress" ? (
            <Badge tone="accent">In progress</Badge>
          ) : (
            <Badge>Not submitted</Badge>
          )}
          {a.requestedSource === "ai" && <Badge>{a.source === "gemini" ? "AI questions" : "Bank (AI unavailable)"}</Badge>}
        </span>
        <span className="mt-0.5 block text-sm text-fg-muted">
          {a.topic || "All topics"} · {DIFFICULTY_LABELS[a.difficulty]}
          {submitted && a.durationSec != null && <> · {formatDuration(a.durationSec)}</>} · {formatDate(a.submittedAt ?? a.startedAt)}
        </span>
      </span>
      <ChevronRight className="hidden h-4 w-4 shrink-0 text-fg-subtle sm:block" aria-hidden />
    </Link>
  );
}

/** The user's quiz attempts, newest first. */
export function QuizHistoryList() {
  const history = useQuestHistory();
  if (history.isPending) {
    return (
      <div className="space-y-3" aria-busy="true">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-20" />
        ))}
      </div>
    );
  }
  if (history.isError) {
    return (
      <EmptyState
        title="Couldn't load your attempts"
        description="Check your connection and try again."
        action={<Button variant="secondary" onClick={() => history.refetch()}>Try again</Button>}
      />
    );
  }
  if (!history.data.length) {
    return (
      <EmptyState
        illustration={<Divya mood="waving" size={88} />}
        title="No assessments yet"
        description="Finish a quest and it will show up here with your score and explanations."
      />
    );
  }
  return (
    <ul className="space-y-3">
      {history.data.map((a) => (
        <li key={a.id}>
          <Row a={a} />
        </li>
      ))}
    </ul>
  );
}
