import { useId, useState } from "react";
import { Pencil } from "lucide-react";
import { Card } from "../ui/Card";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { fieldClasses } from "../ui/Input";
import { useSetOutreachStatus } from "../../hooks/useNetwork";
import { useToast } from "../../hooks/useToast";
import { errorMessage } from "../../lib/errors";
import { cn } from "../../lib/cn";
import { STATUS_TONES, formatDate } from "./format";
import {
  CHANNEL_LABELS,
  KIND_LABELS,
  OUTREACH_STATUSES,
  STATUS_LABELS,
  type Contact,
  type Outreach,
  type OutreachStatus,
} from "../../types/network";

/** Every message, with a status picker. Status changes go through the API so they land in the history. */
export function OutreachList({ outreach, contacts, onOpen }: { outreach: Outreach[]; contacts: Contact[]; onOpen: (o: Outreach) => void }) {
  const [filter, setFilter] = useState<OutreachStatus | "all">("all");
  const filterId = useId();
  const byId = new Map(contacts.map((c) => [c.id, c]));
  const shown = filter === "all" ? outreach : outreach.filter((o) => o.status === filter);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <label htmlFor={filterId} className="text-sm font-medium text-fg">
          Show
        </label>
        <select id={filterId} value={filter} onChange={(e) => setFilter(e.target.value as OutreachStatus | "all")} className={cn(fieldClasses, "w-auto border-border py-1.5")}>
          <option value="all">All ({outreach.length})</option>
          {OUTREACH_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]} ({outreach.filter((o) => o.status === s).length})
            </option>
          ))}
        </select>
      </div>
      {shown.length === 0 ? (
        <p className="rounded-card border border-dashed border-border-strong p-6 text-center text-sm text-fg-muted">No messages with this status.</p>
      ) : (
        <ul className="space-y-3">
          {shown.map((o) => (
            <li key={o.id}>
              <OutreachRow outreach={o} contact={byId.get(o.contactId)} onOpen={onOpen} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function OutreachRow({ outreach: o, contact, onOpen }: { outreach: Outreach; contact?: Contact; onOpen: (o: Outreach) => void }) {
  const setStatus = useSetOutreachStatus();
  const toast = useToast();
  const selectId = useId();

  function change(status: OutreachStatus) {
    setStatus.mutate(
      { id: o.id, change: { status } },
      {
        onSuccess: ({ outreach }) =>
          toast(status === "sent" && outreach.followUpAt ? `Marked as sent. Follow up on ${formatDate(outreach.followUpAt)}.` : `Marked as ${STATUS_LABELS[status].toLowerCase()}`),
        onError: (err) => toast(errorMessage(err) ?? "Couldn't update the status.", "error"),
      },
    );
  }

  return (
    <Card className="p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-medium text-fg">{KIND_LABELS[o.kind]}</p>
            <Badge tone={STATUS_TONES[o.status]}>{STATUS_LABELS[o.status]}</Badge>
            <span className="text-xs text-fg-subtle">{CHANNEL_LABELS[o.channel]}</span>
          </div>
          <p className="text-sm text-fg-muted">
            To {contact?.name ?? "a deleted contact"}
            {contact?.company ? ` at ${contact.company}` : ""}
          </p>
          {o.message && <p className="mt-2 line-clamp-2 text-sm text-fg-muted">{o.message}</p>}
          <p className="mt-2 text-xs text-fg-subtle">
            {o.sentAt ? `Sent ${formatDate(o.sentAt)}` : `Created ${formatDate(o.createdAt)}`}
            {o.followUpAt ? ` · Follow up ${formatDate(o.followUpAt)}` : ""}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <label htmlFor={selectId} className="sr-only">
            Status of {KIND_LABELS[o.kind].toLowerCase()} to {contact?.name ?? "contact"}
          </label>
          <select
            id={selectId}
            value={o.status}
            disabled={setStatus.isPending}
            onChange={(e) => change(e.target.value as OutreachStatus)}
            className={cn(fieldClasses, "w-auto border-border py-1.5")}
          >
            {OUTREACH_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
          <Button variant="secondary" size="sm" onClick={() => onOpen(o)} leftIcon={<Pencil className="h-4 w-4" aria-hidden />}>
            Open
          </Button>
        </div>
      </div>
    </Card>
  );
}
