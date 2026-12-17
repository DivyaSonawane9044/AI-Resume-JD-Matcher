import { Card } from "../ui/Card";
import { Skeleton } from "../ui/Skeleton";
import { CHANNEL_LABELS, KIND_LABELS, type NetworkStats, type RateBucket } from "../../types/network";

/** "33% (2 of 6)" or an honest "not enough data" with the sample size. */
function Rate({ bucket, min }: { bucket: RateBucket; min: number }) {
  if (!bucket.enoughData) {
    return (
      <span className="text-fg-muted">
        Not enough data yet <span className="text-xs">({bucket.sampleSize} of {min} sent)</span>
      </span>
    );
  }
  return (
    <span>
      <span className="font-semibold text-fg">{Math.round(bucket.replyRate!)}%</span>{" "}
      <span className="text-xs text-fg-muted">
        ({bucket.replied} of {bucket.sampleSize})
      </span>
    </span>
  );
}

export function NetworkStatsPanel({ stats, isPending, isError }: { stats?: NetworkStats; isPending: boolean; isError: boolean }) {
  if (isPending) return <Skeleton className="mb-6 h-28 w-full rounded-card" />;
  if (isError || !stats) return <p className="mb-6 text-sm text-danger">Couldn't load your outreach stats.</p>;
  const t = stats.totals;
  const tiles = [
    { label: "Contacts", value: t.contacts, sub: `${t.confirmedContacts} confirmed by you` },
    { label: "Messages sent", value: t.sent, sub: `${t.drafts} draft${t.drafts === 1 ? "" : "s"}` },
    { label: "Awaiting reply", value: t.awaitingReply, sub: t.overdueFollowUps ? `${t.overdueFollowUps} follow-up${t.overdueFollowUps === 1 ? "" : "s"} overdue` : "No overdue follow-ups" },
  ];
  const breakdown = [
    ...stats.byKind.filter((k) => k.sent > 0).map((k) => ({ key: k.key, label: KIND_LABELS[k.key], bucket: k })),
    ...(stats.byChannel.filter((c) => c.sent > 0).length > 1
      ? stats.byChannel.filter((c) => c.sent > 0).map((c) => ({ key: `ch-${c.key}`, label: `Via ${CHANNEL_LABELS[c.key]}`, bucket: c }))
      : []),
  ];

  return (
    <Card className="mb-6 p-5">
      <div className="grid gap-4 sm:grid-cols-4">
        {tiles.map((tile) => (
          <div key={tile.label}>
            <p className="text-xs font-medium uppercase tracking-wide text-fg-subtle">{tile.label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-fg">{tile.value}</p>
            <p className="text-xs text-fg-muted">{tile.sub}</p>
          </div>
        ))}
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-fg-subtle">Reply rate</p>
          <p className="mt-1 text-sm">
            <Rate bucket={stats.overall} min={stats.minSample} />
          </p>
          <p className="text-xs text-fg-muted">From messages you marked as sent.</p>
        </div>
      </div>
      {breakdown.length > 0 && (
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer font-medium text-fg-muted hover:text-fg">Reply rate by message type</summary>
          <ul className="mt-2 divide-y divide-border">
            {breakdown.map((b) => (
              <li key={b.key} className="flex items-center justify-between gap-4 py-1.5">
                <span className="text-fg">{b.label}</span>
                <Rate bucket={b.bucket} min={stats.minSample} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </Card>
  );
}
