import { useState } from "react";
import { Link } from "react-router";
import { Check, ExternalLink, Video, X } from "lucide-react";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { fieldClasses } from "../ui/Input";
import { cn } from "../../lib/cn";
import { STATUS_LABELS, STATUS_TONES, formatSlot, isFuture } from "../../lib/career/mentors";
import type { BookingStatus, MentorBooking } from "../../types/career/mentors";

/** One booking, from the viewer's side. Actions follow the server's role rules. */
export function BookingCard({
  booking: b,
  onUpdate,
  pending,
}: {
  booking: MentorBooking;
  onUpdate: (patch: { status?: BookingStatus; mentorNote?: string }) => void;
  pending: boolean;
}) {
  const [note, setNote] = useState(b.mentorNote);
  const upcoming = isFuture(b.slotStart);
  const asMentor = b.role === "mentor";
  const other = asMentor ? b.menteeName : b.mentorName;

  return (
    <li className="rounded-card border border-border bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="break-words font-semibold text-fg">{b.topic}</p>
          <p className="text-sm text-fg-muted">
            {asMentor ? "From " : "With "}
            {asMentor ? (
              <span className="text-fg">{other}</span>
            ) : (
              <Link to={`/mentors/${b.mentorUserId}`} className="text-fg underline-offset-4 hover:underline">
                {other}
              </Link>
            )}{" "}
            · {formatSlot(b.slotStart)} · {b.durationMin} min
          </p>
        </div>
        <Badge tone={STATUS_TONES[b.status]}>{STATUS_LABELS[b.status]}</Badge>
      </div>

      {b.message && <p className="mt-3 whitespace-pre-line break-words rounded-lg bg-surface-2 p-3 text-sm text-fg">{b.message}</p>}
      {!asMentor && b.mentorNote && (
        <p className="mt-3 break-words text-sm text-fg-muted">
          <span className="font-medium text-fg">Note from {b.mentorName}:</span> {b.mentorNote}
        </p>
      )}

      {b.meetingLink && (b.status === "accepted" || (asMentor && b.status === "requested")) && (
        <p className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <Video className="h-4 w-4 text-fg-muted" aria-hidden />
          {asMentor && b.status === "requested" ? (
            <span className="text-fg-muted">Your meeting link is shared with {other} only after you accept.</span>
          ) : (
            <a href={b.meetingLink} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 break-all font-medium text-accent-text underline-offset-4 hover:underline">
              Join meeting <ExternalLink className="h-3.5 w-3.5" aria-hidden />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          )}
        </p>
      )}
      {!asMentor && b.status === "requested" && (
        <p className="mt-3 text-sm text-fg-muted">Waiting for {b.mentorName} to accept. The meeting link appears here once they do.</p>
      )}

      {asMentor && (b.status === "requested" || b.status === "accepted") && (
        <div className="mt-3">
          <label htmlFor={`note-${b.id}`} className="mb-1 block text-xs font-medium text-fg-muted">
            Note to {other} (optional)
          </label>
          <input id={`note-${b.id}`} value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} className={cn(fieldClasses, "border-border")} placeholder="e.g. Please bring your resume" />
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {asMentor && b.status === "requested" && upcoming && (
          <>
            <Button size="sm" loading={pending} leftIcon={<Check className="h-4 w-4" aria-hidden />} onClick={() => onUpdate({ status: "accepted", mentorNote: note })}>
              Accept
            </Button>
            <Button size="sm" variant="secondary" disabled={pending} leftIcon={<X className="h-4 w-4" aria-hidden />} onClick={() => onUpdate({ status: "declined", mentorNote: note })}>
              Decline
            </Button>
          </>
        )}
        {asMentor && b.status === "requested" && !upcoming && (
          <Button size="sm" variant="secondary" disabled={pending} onClick={() => onUpdate({ status: "declined" })}>
            Close expired request
          </Button>
        )}
        {asMentor && b.status === "accepted" && (
          <>
            {note !== b.mentorNote && (
              <Button size="sm" variant="secondary" disabled={pending} onClick={() => onUpdate({ mentorNote: note })}>
                Save note
              </Button>
            )}
            {upcoming ? (
              <Button size="sm" variant="ghost" disabled={pending} onClick={() => onUpdate({ status: "cancelled" })}>
                Cancel session
              </Button>
            ) : (
              <Button size="sm" disabled={pending} onClick={() => onUpdate({ status: "completed" })}>
                Mark completed
              </Button>
            )}
          </>
        )}
        {!asMentor && (b.status === "requested" || b.status === "accepted") && upcoming && (
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => onUpdate({ status: "cancelled" })}>
            Cancel booking
          </Button>
        )}
      </div>
    </li>
  );
}
