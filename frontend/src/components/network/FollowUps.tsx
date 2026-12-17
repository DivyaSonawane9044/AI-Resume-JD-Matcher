import { AlarmClock, Check, MessageCircleReply, MinusCircle } from "lucide-react";
import { Card } from "../ui/Card";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { useSetOutreachStatus, useUpdateOutreach } from "../../hooks/useNetwork";
import { useToast } from "../../hooks/useToast";
import { errorMessage } from "../../lib/errors";
import { addDays, formatDate } from "./format";
import { KIND_LABELS, type Outreach, type Reminder } from "../../types/network";

const SNOOZE_DAYS = 3;

/** Follow-ups that are due or overdue, with snooze / done / outcome buttons. */
export function FollowUpList({ reminders, onOpen }: { reminders: Reminder[]; onOpen: (o: Outreach) => void }) {
  return (
    <ul className="space-y-3">
      {reminders.map((r) => (
        <li key={r.outreach.id}>
          <FollowUpRow reminder={r} onOpen={onOpen} />
        </li>
      ))}
    </ul>
  );
}

function FollowUpRow({ reminder: r, onOpen }: { reminder: Reminder; onOpen: (o: Outreach) => void }) {
  const update = useUpdateOutreach();
  const setStatus = useSetOutreachStatus();
  const toast = useToast();
  const busy = update.isPending || setStatus.isPending;
  const name = r.contact?.name ?? "this contact";
  const onError = (err: unknown) => toast(errorMessage(err) ?? "Couldn't update it.", "error");

  const snooze = () =>
    update.mutate(
      { id: r.outreach.id, patch: { followUpAt: addDays(new Date(), SNOOZE_DAYS).toISOString() } },
      { onSuccess: () => toast(`Snoozed for ${SNOOZE_DAYS} days`), onError },
    );
  const done = () =>
    update.mutate({ id: r.outreach.id, patch: { followUpAt: null } }, { onSuccess: () => toast("Follow-up done"), onError });
  const outcome = (status: "replied" | "no_response") =>
    setStatus.mutate(
      { id: r.outreach.id, change: { status } },
      { onSuccess: () => toast(status === "replied" ? "Nice! Marked as replied" : "Marked as no response"), onError },
    );

  return (
    <Card className="p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-medium text-fg">Follow up with {name}</p>
            {r.state === "overdue" ? (
              <Badge tone="danger">
                Overdue {r.daysOverdue} day{r.daysOverdue === 1 ? "" : "s"}
              </Badge>
            ) : r.state === "due" ? (
              <Badge tone="warning">Due today</Badge>
            ) : (
              <Badge>Due {formatDate(r.outreach.followUpAt)}</Badge>
            )}
          </div>
          <p className="text-sm text-fg-muted">
            {KIND_LABELS[r.outreach.kind]}
            {r.outreach.sentAt ? `, sent ${formatDate(r.outreach.sentAt)}` : ""}
            {r.contact?.company ? ` · ${r.contact.company}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => onOpen(r.outreach)}>
            Open
          </Button>
          <Button variant="ghost" size="sm" onClick={snooze} disabled={busy} leftIcon={<AlarmClock className="h-4 w-4" aria-hidden />}>
            Snooze {SNOOZE_DAYS} days
          </Button>
          <Button variant="ghost" size="sm" onClick={() => outcome("replied")} disabled={busy} leftIcon={<MessageCircleReply className="h-4 w-4" aria-hidden />}>
            Got a reply
          </Button>
          <Button variant="ghost" size="sm" onClick={() => outcome("no_response")} disabled={busy} leftIcon={<MinusCircle className="h-4 w-4" aria-hidden />}>
            No response
          </Button>
          <Button size="sm" onClick={done} disabled={busy} leftIcon={<Check className="h-4 w-4" aria-hidden />}>
            Done
          </Button>
        </div>
      </div>
    </Card>
  );
}
