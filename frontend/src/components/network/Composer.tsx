import { useId, useState } from "react";
import { AlertTriangle, CalendarClock, Check, Copy, ExternalLink, Mail, Send, Sparkles } from "lucide-react";
import { Drawer } from "./Drawer";
import { Button } from "../ui/Button";
import { buttonClasses } from "../ui/buttonStyles";
import { fieldClasses } from "../ui/Input";
import { FormAlert } from "../ui/Alert";
import { DemoDataBadge } from "../analysis/DemoDataBadge";
import {
  useApplicationOptions,
  useCreateOutreach,
  useDraftMessage,
  useSetOutreachStatus,
  useUpdateOutreach,
} from "../../hooks/useNetwork";
import { useToast } from "../../hooks/useToast";
import { errorMessage } from "../../lib/errors";
import { cn } from "../../lib/cn";
import { formatDate, fromDateInput, mailtoHref, toDateInput } from "./format";
import {
  CHANNEL_LABELS,
  DRAFT_TONES,
  KIND_LABELS,
  LINKEDIN_NOTE_LIMIT,
  OUTREACH_CHANNELS,
  OUTREACH_KINDS,
  TONE_LABELS,
  type Contact,
  type DraftResponse,
  type DraftTone,
  type Outreach,
  type OutreachChannel,
  type OutreachKind,
} from "../../types/network";

const defaultChannel = (kind: OutreachKind): OutreachChannel => (kind === "connection_request" ? "linkedin" : "email");

/** LinkedIn connection notes are capped at 300 characters. */
const limitFor = (kind: OutreachKind, channel: OutreachChannel) =>
  kind === "connection_request" && channel === "linkedin" ? LINKEDIN_NOTE_LIMIT : null;

/**
 * Draft → edit → copy / open email / open profile → "Mark as sent". Nothing is sent from the app:
 * the user sends it themselves and then tells us. Mount only while open.
 */
export function Composer({
  contacts,
  contact: initialContact,
  outreach,
  onClose,
}: {
  contacts: Contact[];
  contact?: Contact;
  /** An existing message to continue editing. */
  outreach?: Outreach;
  onClose: () => void;
}) {
  const id = useId();
  const toast = useToast();
  const [contactId, setContactId] = useState(outreach?.contactId ?? initialContact?.id ?? "");
  const [kind, setKind] = useState<OutreachKind>(outreach?.kind ?? "connection_request");
  const [channel, setChannel] = useState<OutreachChannel>(outreach?.channel ?? defaultChannel(outreach?.kind ?? "connection_request"));
  const [tone, setTone] = useState<DraftTone>("professional");
  const [applicationId, setApplicationId] = useState(outreach?.applicationId ?? "");
  const [extra, setExtra] = useState("");
  const [subject, setSubject] = useState(outreach?.subject ?? "");
  const [message, setMessage] = useState(outreach?.message ?? "");
  const [saved, setSaved] = useState<Outreach | null>(outreach ?? null);
  const [result, setResult] = useState<DraftResponse | null>(null);
  const [followUp, setFollowUp] = useState("");

  const draft = useDraftMessage();
  const create = useCreateOutreach();
  const update = useUpdateOutreach();
  const setStatus = useSetOutreachStatus();
  const applications = useApplicationOptions();

  const contact = contacts.find((c) => c.id === contactId) ?? (initialContact?.id === contactId ? initialContact : undefined);
  const limit = limitFor(kind, channel);
  const over = limit != null && message.length > limit;
  const empty = !message.trim();
  const sent = saved && saved.status !== "draft";
  const busy = create.isPending || update.isPending || setStatus.isPending;
  const placeholders = [...new Set(message.match(/\[[^\][\n]{1,60}\]/g) ?? [])];

  function onKind(k: OutreachKind) {
    setKind(k);
    setChannel(defaultChannel(k));
  }

  function generate() {
    draft.mutate(
      { kind, tone, channel, contactId: contactId || undefined, applicationId: applicationId || undefined, extra: extra.trim() || undefined },
      {
        onSuccess: (res) => {
          setResult(res);
          setMessage(res.draft.message);
          setSubject(res.draft.subject);
        },
      },
    );
  }

  /** Creates or updates the outreach with the current text. */
  async function persist(): Promise<Outreach> {
    const body = { kind, channel, subject: channel === "email" ? subject : "", message, applicationId: applicationId || null };
    const res = saved
      ? await update.mutateAsync({ id: saved.id, patch: body })
      : await create.mutateAsync({ contactId, ...body });
    setSaved(res.outreach);
    return res.outreach;
  }

  async function saveDraft() {
    if (!contactId) return toast("Pick a contact first.", "error");
    try {
      await persist();
      toast("Draft saved");
    } catch (err) {
      toast(errorMessage(err) ?? "Couldn't save the draft.", "error");
    }
  }

  async function markSent() {
    if (!contactId) return toast("Pick a contact first.", "error");
    try {
      const o = await persist();
      const res = await setStatus.mutateAsync({ id: o.id, change: { status: "sent" } });
      setSaved(res.outreach);
      setFollowUp(toDateInput(res.outreach.followUpAt));
      toast("Marked as sent");
    } catch (err) {
      toast(errorMessage(err) ?? "Couldn't mark it as sent.", "error");
    }
  }

  async function saveFollowUp() {
    if (!saved) return;
    try {
      const res = await update.mutateAsync({ id: saved.id, patch: { followUpAt: fromDateInput(followUp) } });
      setSaved(res.outreach);
      toast(res.outreach.followUpAt ? `Follow-up set for ${formatDate(res.outreach.followUpAt)}` : "No follow-up reminder");
      onClose();
    } catch (err) {
      toast(errorMessage(err) ?? "Couldn't save the follow-up date.", "error");
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(channel === "email" && subject ? `Subject: ${subject}\n\n${message}` : message);
      toast("Copied. Paste it into LinkedIn or your email, then mark it as sent.");
    } catch {
      toast("Couldn't copy. Select the text and copy it manually.", "error");
    }
  }

  return (
    <Drawer
      title={outreach ? "Edit message" : "Draft a message"}
      description="Nothing is sent from here. Copy it or open your email or their profile, send it yourself, then mark it as sent."
      onClose={onClose}
    >
      {sent ? (
        <div className="space-y-4" role="status">
          <div className="flex items-start gap-3 rounded-lg bg-success-soft p-4 text-sm text-success">
            <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <p>
              Marked as sent{saved?.sentAt ? ` on ${formatDate(saved.sentAt)}` : ""}.
              {saved?.followUpAt ? ` We suggest following up on ${formatDate(saved.followUpAt)} if you haven't heard back.` : " No follow-up needed for this one."}
            </p>
          </div>
          <div>
            <label htmlFor={`${id}-follow`} className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-fg">
              <CalendarClock className="h-4 w-4" aria-hidden />
              Follow-up reminder
            </label>
            <input id={`${id}-follow`} type="date" value={followUp} onChange={(e) => setFollowUp(e.target.value)} className={cn(fieldClasses, "border-border sm:max-w-xs")} />
            <p className="mt-1.5 text-sm text-fg-muted">Clear the date for no reminder.</p>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
            <Button onClick={saveFollowUp} loading={update.isPending}>
              Save follow-up date
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <FormAlert message={draft.isError ? errorMessage(draft.error) : null} />

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor={`${id}-contact`} className="mb-1.5 block text-sm font-medium text-fg">
                To
              </label>
              <select
                id={`${id}-contact`}
                value={contactId}
                onChange={(e) => setContactId(e.target.value)}
                disabled={!!saved}
                className={cn(fieldClasses, "border-border")}
              >
                <option value="">Pick a contact…</option>
                {contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.company ? ` (${c.company})` : ""}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor={`${id}-kind`} className="mb-1.5 block text-sm font-medium text-fg">
                Message type
              </label>
              <select id={`${id}-kind`} value={kind} onChange={(e) => onKind(e.target.value as OutreachKind)} className={cn(fieldClasses, "border-border")}>
                {OUTREACH_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {KIND_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor={`${id}-channel`} className="mb-1.5 block text-sm font-medium text-fg">
                Channel
              </label>
              <select id={`${id}-channel`} value={channel} onChange={(e) => setChannel(e.target.value as OutreachChannel)} className={cn(fieldClasses, "border-border")}>
                {OUTREACH_CHANNELS.map((c) => (
                  <option key={c} value={c}>
                    {CHANNEL_LABELS[c]}
                  </option>
                ))}
              </select>
            </div>
            {applications.data && applications.data.length > 0 && (
              <div className="sm:col-span-2">
                <label htmlFor={`${id}-app`} className="mb-1.5 block text-sm font-medium text-fg">
                  About an application (optional)
                </label>
                <select id={`${id}-app`} value={applicationId} onChange={(e) => setApplicationId(e.target.value)} className={cn(fieldClasses, "border-border")}>
                  <option value="">None</option>
                  {applications.data.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title} at {a.company}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <fieldset>
            <legend className="mb-1.5 block text-sm font-medium text-fg">Tone</legend>
            <div className="grid grid-cols-3 gap-2">
              {DRAFT_TONES.map((t) => (
                <label
                  key={t}
                  className={cn(
                    "flex min-h-10 cursor-pointer items-center justify-center rounded-lg border px-2 text-sm transition-colors has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-brand/20",
                    tone === t ? "border-accent bg-accent-soft font-medium text-accent-text" : "border-border bg-surface text-fg-muted hover:text-fg",
                  )}
                >
                  <input type="radio" name={`${id}-tone`} value={t} checked={tone === t} onChange={() => setTone(t)} className="sr-only" />
                  {TONE_LABELS[t]}
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <label htmlFor={`${id}-extra`} className="mb-1.5 block text-sm font-medium text-fg">
              Anything to mention? (optional)
            </label>
            <input
              id={`${id}-extra`}
              value={extra}
              onChange={(e) => setExtra(e.target.value)}
              maxLength={500}
              placeholder="e.g. we met at the React Bangalore meetup"
              className={cn(fieldClasses, "border-border")}
            />
            <p className="mt-1.5 text-xs text-fg-muted">Drafts use only your profile, this contact and what you type here. Nothing is made up.</p>
          </div>

          <Button variant="brand" onClick={generate} loading={draft.isPending} leftIcon={<Sparkles className="h-4 w-4" aria-hidden />}>
            {message ? "Write a new draft" : "Generate draft"}
          </Button>

          {result && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
              {result.source === "mock" && <DemoDataBadge reason={result.mockReason} />}
              {result.source === "mock" && <span>Written from a template with your real details.</span>}
            </div>
          )}
          {result?.draft.warnings.map((w) => (
            <p key={w} className="flex gap-2 rounded-lg bg-warning-soft px-3 py-2 text-sm text-warning">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              {w}
            </p>
          ))}

          {channel === "email" && (
            <div>
              <label htmlFor={`${id}-subject`} className="mb-1.5 block text-sm font-medium text-fg">
                Subject
              </label>
              <input id={`${id}-subject`} value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={200} className={cn(fieldClasses, "border-border")} />
            </div>
          )}

          <div>
            <label htmlFor={`${id}-message`} className="mb-1.5 block text-sm font-medium text-fg">
              Message
            </label>
            <textarea
              id={`${id}-message`}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={limit ? 6 : 12}
              maxLength={5000}
              aria-invalid={over || undefined}
              aria-describedby={`${id}-count`}
              className={cn(fieldClasses, "resize-y", over ? "border-danger" : "border-border")}
            />
            <div id={`${id}-count`} className="mt-1.5 flex justify-between gap-4 text-sm">
              <span className={over ? "text-danger" : "text-fg-muted"}>
                {over
                  ? `LinkedIn allows ${limit} characters in a connection note. Remove ${message.length - limit!} to fit.`
                  : placeholders.length
                    ? `Fill in or delete: ${placeholders.join(", ")}`
                    : limit
                      ? "LinkedIn connection notes are limited to 300 characters."
                      : "Edit freely before you send it."}
              </span>
              <span className={cn("shrink-0 tabular-nums", over ? "font-medium text-danger" : "text-fg-muted")} data-testid="char-count">
                {limit ? `${message.length} / ${limit}` : `${message.length} characters`}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 border-t border-border pt-4">
            <Button variant="secondary" size="sm" onClick={copy} disabled={empty} leftIcon={<Copy className="h-4 w-4" aria-hidden />}>
              Copy
            </Button>
            {contact?.email && (
              <a
                href={mailtoHref(contact.email, channel === "email" ? subject : "", message)}
                className={buttonClasses({ variant: "secondary", size: "sm" })}
                aria-disabled={empty || undefined}
              >
                <Mail className="h-4 w-4" aria-hidden />
                Open email
              </a>
            )}
            {contact?.profileUrl && (
              <a href={contact.profileUrl} target="_blank" rel="noopener noreferrer" className={buttonClasses({ variant: "secondary", size: "sm" })}>
                <ExternalLink className="h-4 w-4" aria-hidden />
                Open profile
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            )}
            <span className="flex-1" />
            <Button variant="ghost" size="sm" onClick={saveDraft} disabled={empty || !contactId || busy}>
              Save draft
            </Button>
            <Button size="sm" onClick={markSent} disabled={empty || over || !contactId} loading={busy} leftIcon={<Send className="h-4 w-4" aria-hidden />}>
              Mark as sent
            </Button>
          </div>
          {!contactId && <p className="text-xs text-fg-muted">Pick a contact to save or mark this message as sent.</p>}
        </div>
      )}
    </Drawer>
  );
}
