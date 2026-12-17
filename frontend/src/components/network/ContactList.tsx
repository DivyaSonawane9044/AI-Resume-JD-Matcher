import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BadgeCheck, Building2, ChevronDown, ExternalLink, Mail, MessageSquareText, Pencil } from "lucide-react";
import { Card } from "../ui/Card";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Skeleton } from "../ui/Skeleton";
import { useContactTimeline } from "../../hooks/useNetwork";
import { cn } from "../../lib/cn";
import { STATUS_TONES, formatDate } from "./format";
import { CHANNEL_LABELS, KIND_LABELS, STATUS_LABELS, type Contact, type Outreach } from "../../types/network";

export function ConfirmedBadge({ verified }: { verified: boolean }) {
  return verified ? (
    <Badge tone="success" title="You marked this contact as confirmed">
      <BadgeCheck className="h-3.5 w-3.5" aria-hidden />
      Confirmed by you
    </Badge>
  ) : (
    <Badge tone="neutral" title="You haven't confirmed this contact yet">
      Not confirmed
    </Badge>
  );
}

export function ContactCard({
  contact,
  onEdit,
  onDraft,
  onOpenOutreach,
}: {
  contact: Contact;
  onEdit: (c: Contact) => void;
  onDraft: (c: Contact) => void;
  onOpenOutreach: (o: Outreach) => void;
}) {
  const [open, setOpen] = useState(false);
  const c = contact;
  const timelineId = `timeline-${c.id}`;

  return (
    <Card className="p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold text-fg">{c.name}</h3>
            <ConfirmedBadge verified={c.verified} />
          </div>
          {(c.role || c.company) && (
            <p className="mt-0.5 flex items-center gap-1.5 text-sm text-fg-muted">
              <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden />
              {[c.role, c.company].filter(Boolean).join(" at ")}
            </p>
          )}
          {c.specialisation && <p className="mt-1 text-sm text-fg-muted">Hires for: {c.specialisation}</p>}
          <p className="mt-1 text-xs text-fg-subtle">
            {c.source ? `How you know them: ${c.source}` : "Source not noted"} · Added {formatDate(c.createdAt)}
          </p>
          {c.tags.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {c.tags.map((t) => (
                <Badge key={t}>{t}</Badge>
              ))}
            </div>
          )}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button size="sm" onClick={() => onDraft(c)} leftIcon={<MessageSquareText className="h-4 w-4" aria-hidden />}>
            Draft message
            <span className="sr-only"> to {c.name}</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={() => onEdit(c)} leftIcon={<Pencil className="h-4 w-4" aria-hidden />}>
            Edit
            <span className="sr-only"> {c.name}</span>
          </Button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        {c.profileUrl && (
          <a href={c.profileUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-accent-text hover:underline">
            Profile <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            <span className="sr-only">of {c.name} (opens in a new tab)</span>
          </a>
        )}
        {c.email && (
          <a href={`mailto:${c.email}`} className="inline-flex items-center gap-1 text-accent-text hover:underline">
            <Mail className="h-3.5 w-3.5" aria-hidden /> {c.email}
          </a>
        )}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={timelineId}
          onClick={() => setOpen((o) => !o)}
          className="ml-auto inline-flex items-center gap-1 rounded-md font-medium text-fg-muted hover:text-fg focus:outline-none focus-visible:ring-4 focus-visible:ring-brand/20"
        >
          Timeline
          <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} aria-hidden />
        </button>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={timelineId}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <Timeline contact={c} onOpenOutreach={onOpenOutreach} />
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}

/** Everything that happened with this contact, newest first: when they were added, confirmed, and each message's status changes. */
function Timeline({ contact, onOpenOutreach }: { contact: Contact; onOpenOutreach: (o: Outreach) => void }) {
  const q = useContactTimeline(contact.id);
  if (q.isPending) return <Skeleton className="mt-4 h-20 w-full" />;
  if (q.isError) return <p className="mt-4 text-sm text-danger">Couldn't load the timeline.</p>;

  type Event = { at: string; label: string; detail?: string; outreach?: Outreach; tone: keyof typeof STATUS_TONES | "info" };
  const events: Event[] = [{ at: contact.createdAt, label: "Added to your contacts", tone: "info" }];
  if (contact.verifiedAt) events.push({ at: contact.verifiedAt, label: "Confirmed by you", tone: "replied" });
  for (const o of q.data.outreach) {
    for (const h of o.history) {
      events.push({
        at: h.at,
        label: `${KIND_LABELS[o.kind]}: ${STATUS_LABELS[h.status].toLowerCase()}`,
        detail: [CHANNEL_LABELS[o.channel], h.note].filter(Boolean).join(" · "),
        outreach: o,
        tone: h.status,
      });
    }
  }
  events.sort((a, b) => b.at.localeCompare(a.at));

  return (
    <ol className="mt-4 space-y-3 border-l border-border pl-4">
      {events.map((e, i) => (
        <li key={`${e.at}-${i}`} className="relative text-sm">
          <span
            aria-hidden
            className={cn(
              "absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-surface",
              e.tone === "replied" ? "bg-success" : e.tone === "sent" ? "bg-accent" : e.tone === "no_response" ? "bg-warning" : "bg-border-strong",
            )}
          />
          <p className="text-fg">
            {e.outreach ? (
              <button type="button" onClick={() => onOpenOutreach(e.outreach!)} className="text-left font-medium hover:underline">
                {e.label}
              </button>
            ) : (
              <span className="font-medium">{e.label}</span>
            )}
          </p>
          <p className="text-xs text-fg-muted">
            {formatDate(e.at)}
            {e.detail ? ` · ${e.detail}` : ""}
          </p>
        </li>
      ))}
      {q.data.outreach.length === 0 && <li className="text-sm text-fg-muted">No messages yet. Use “Draft message” to write the first one.</li>}
    </ol>
  );
}
