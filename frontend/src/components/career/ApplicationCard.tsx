import { useEffect, useId, useRef, useState, type DragEvent } from "react";
import { motion } from "framer-motion";
import { Bell, ExternalLink, GripVertical, MapPin, Pencil, Trash2 } from "lucide-react";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { cn } from "../../lib/cn";
import { formatDate } from "../../lib/score";
import { daysUntil, formatSalary } from "../../lib/career/applications";
import { APPLICATION_STAGES, STAGE_LABELS, type Application, type ApplicationStage } from "../../types/career/application";

function reminderLabel(iso: string) {
  const d = daysUntil(iso);
  if (d < 0) return { text: `Reminder overdue (${formatDate(iso, { day: "numeric", month: "short" })})`, tone: "danger" as const };
  if (d === 0) return { text: "Reminder today", tone: "warning" as const };
  if (d === 1) return { text: "Reminder tomorrow", tone: "warning" as const };
  return { text: `Reminder ${formatDate(iso, { day: "numeric", month: "short" })}`, tone: "neutral" as const };
}

/**
 * One Kanban card. Drag it (native HTML5 DnD) or use the "Move to" select, which works with a keyboard,
 * a screen reader or a touch screen where drag and drop doesn't.
 */
export function ApplicationCard({
  application: a,
  onMove,
  onEdit,
  onDelete,
  deleting = false,
  dragging = false,
  celebrate = false,
  focusMoveControl = false,
  onDragStart,
  onDragEnd,
}: {
  application: Application;
  onMove: (stage: ApplicationStage) => void;
  onEdit: () => void;
  onDelete: () => void;
  deleting?: boolean;
  dragging?: boolean;
  celebrate?: boolean;
  /** After a keyboard move the card remounts in its new column; this puts focus back on its control. */
  focusMoveControl?: boolean;
  onDragStart?: (e: DragEvent<HTMLDivElement>) => void;
  onDragEnd?: () => void;
}) {
  const selectId = useId();
  const selectRef = useRef<HTMLSelectElement>(null);
  const [confirming, setConfirming] = useState(false);
  const salary = formatSalary(a.salary);
  const reminder = a.reminderAt && a.stage !== "offer" && a.stage !== "rejected" ? reminderLabel(a.reminderAt) : null;

  useEffect(() => {
    if (focusMoveControl) selectRef.current?.focus();
  }, [focusMoveControl]);

  return (
    <motion.div
      animate={celebrate ? { scale: [1, 1.04, 1] } : { scale: 1 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      className={cn(
        "rounded-xl border bg-surface p-3.5 shadow-card transition-[box-shadow,opacity,border-color] duration-150",
        celebrate ? "border-success ring-4 ring-success/20" : "border-border hover:border-border-strong",
        dragging && "opacity-50",
      )}
    >
      <div draggable onDragStart={onDragStart} onDragEnd={onDragEnd} className="flex cursor-grab items-start gap-2 active:cursor-grabbing">
        <GripVertical className="mt-0.5 hidden h-4 w-4 shrink-0 text-fg-subtle sm:block" aria-hidden />
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-sm font-semibold leading-snug text-fg">{a.title}</h3>
          <p className="mt-0.5 break-words text-sm text-fg-muted">{a.company}</p>
        </div>
      </div>

      {(a.location || a.platform || salary || reminder) && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {a.platform && <Badge>{a.platform}</Badge>}
          {salary && <Badge>{salary}</Badge>}
          {a.location && (
            <span className="inline-flex items-center gap-1 text-xs text-fg-muted">
              <MapPin className="h-3 w-3" aria-hidden />
              {a.location}
            </span>
          )}
          {reminder && (
            <Badge tone={reminder.tone}>
              <Bell className="h-3 w-3" aria-hidden />
              {reminder.text}
            </Badge>
          )}
        </div>
      )}

      <div className="mt-3 flex items-end gap-1.5">
        <div className="min-w-0 flex-1">
          <label htmlFor={selectId} className="sr-only">
            Move {a.title} at {a.company} to
          </label>
          <select
            id={selectId}
            ref={selectRef}
            value={a.stage}
            onChange={(e) => onMove(e.target.value as ApplicationStage)}
            className="h-8 w-full rounded-lg border border-border bg-surface-2 px-2 text-xs font-medium text-fg focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/20"
          >
            {APPLICATION_STAGES.map((s) => (
              <option key={s} value={s}>
                {s === a.stage ? `In ${STAGE_LABELS[s]}` : `Move to ${STAGE_LABELS[s]}`}
              </option>
            ))}
          </select>
        </div>
        {a.jobUrl && (
          <a
            href={a.jobUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open the job posting for ${a.title} (new tab)`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-fg-muted hover:bg-surface-2 hover:text-fg"
          >
            <ExternalLink className="h-4 w-4" aria-hidden />
          </a>
        )}
        <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Edit ${a.title} at ${a.company}`} onClick={onEdit}>
          <Pencil className="h-4 w-4" aria-hidden />
        </Button>
        <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Delete ${a.title} at ${a.company}`} onClick={() => setConfirming(true)}>
          <Trash2 className="h-4 w-4" aria-hidden />
        </Button>
      </div>

      {confirming && (
        <div role="group" aria-label="Confirm delete" className="mt-3 flex items-center justify-between gap-2 rounded-lg bg-danger-soft px-2.5 py-2">
          <span className="text-xs font-medium text-danger">Delete this application?</span>
          <div className="flex gap-1">
            <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button variant="danger" size="sm" className="h-7 px-2 text-xs" loading={deleting} onClick={onDelete} autoFocus>
              Delete
            </Button>
          </div>
        </div>
      )}
    </motion.div>
  );
}
