import { useId, useState } from "react";
import { AlertTriangle, Check, Pencil, RotateCcw } from "lucide-react";
import { Button } from "../../ui/Button";
import { Badge } from "../../ui/Badge";
import { fieldClasses } from "../../ui/Input";
import { SideBySideDiff } from "./WordDiff";
import { CHANGE_LABELS } from "../../../lib/resume/tailor";
import { cn } from "../../../lib/cn";
import type { TailorChange } from "../../../types/resume";

type Props = {
  changes: TailorChange[];
  accepted: ReadonlySet<string>;
  edits: Readonly<Record<string, string>>;
  onToggle: (id: string, on: boolean) => void;
  onAll: (on: boolean) => void;
  onEdit: (id: string, text: string | null) => void;
};

function ChangeCard({ change, on, edit, onToggle, onEdit }: { change: TailorChange; on: boolean; edit: string | undefined; onToggle: (on: boolean) => void; onEdit: (text: string | null) => void }) {
  const [editing, setEditing] = useState(false);
  const id = useId();
  const text = edit ?? change.improved;
  const canEdit = change.kind !== "skills";
  return (
    <li className={cn("rounded-card border bg-surface p-4 transition-colors sm:p-5", on ? "border-brand/40 shadow-sm" : "border-border opacity-80")}>
      <div className="flex items-start gap-3">
        <input
          id={`${id}-on`}
          type="checkbox"
          checked={on}
          onChange={(e) => onToggle(e.target.checked)}
          className="mt-1 h-4 w-4 shrink-0 accent-[var(--brand)]"
          aria-describedby={`${id}-reason`}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor={`${id}-on`} className="text-sm font-semibold text-fg">
              {CHANGE_LABELS[change.kind]}
            </label>
            {edit != null && <Badge tone="accent">Edited</Badge>}
            {change.needsReview && (
              <Badge tone="warning">
                <AlertTriangle className="h-3 w-3" aria-hidden /> Check this
              </Badge>
            )}
          </div>
          <p id={`${id}-reason`} className="mt-0.5 text-xs text-fg-muted">
            {change.reason}
          </p>
        </div>
        {canEdit && (
          <div className="flex shrink-0 gap-1">
            {edit != null && (
              <Button variant="ghost" size="icon" aria-label="Undo my edit" onClick={() => onEdit(null)}>
                <RotateCcw className="h-4 w-4" aria-hidden />
              </Button>
            )}
            <Button variant="ghost" size="icon" aria-label={editing ? "Done editing" : "Edit this change"} aria-pressed={editing} onClick={() => setEditing((v) => !v)}>
              {editing ? <Check className="h-4 w-4" aria-hidden /> : <Pencil className="h-4 w-4" aria-hidden />}
            </Button>
          </div>
        )}
      </div>

      {change.needsReview && change.reviewNotes.length > 0 && (
        <ul className="mt-3 space-y-1 rounded-lg bg-warning-soft px-3 py-2 text-xs text-warning" role="note">
          {change.reviewNotes.map((n) => (
            <li key={n} className="flex gap-1.5">
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
              {n}
            </li>
          ))}
        </ul>
      )}

      {editing && canEdit ? (
        <div className="mt-3">
          <label htmlFor={`${id}-text`} className="mb-1 block text-xs font-medium text-fg-muted">
            Your version
          </label>
          <textarea
            id={`${id}-text`}
            value={text}
            rows={change.kind === "bullet" ? 2 : 4}
            maxLength={change.kind === "bullet" ? 400 : 1500}
            onChange={(e) => onEdit(e.target.value)}
            className={cn(fieldClasses, "resize-y border-border")}
          />
          <p className="mt-1 text-xs text-fg-subtle">Replace placeholders like [X%] with your real numbers, or remove them.</p>
        </div>
      ) : null}
      <SideBySideDiff before={change.original} after={text} className="mt-3" />
    </li>
  );
}

/** Step 3: every suggested change with its diff; accept, reject or edit each one. */
export function ChangeList({ changes, accepted, edits, onToggle, onAll, onEdit }: Props) {
  const count = changes.filter((c) => accepted.has(c.id)).length;
  const review = changes.filter((c) => c.needsReview).length;
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-fg-muted" role="status">
          <span className="font-semibold text-fg">{count}</span> of {changes.length} changes accepted
          {review > 0 && (
            <>
              {" · "}
              <span className="text-warning">{review} to check</span>
            </>
          )}
        </p>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => onAll(true)} disabled={count === changes.length}>
            Accept all
          </Button>
          <Button variant="ghost" size="sm" onClick={() => onAll(false)} disabled={count === 0}>
            Accept none
          </Button>
        </div>
      </div>
      <ul className="space-y-4">
        {changes.map((c) => (
          <ChangeCard key={c.id} change={c} on={accepted.has(c.id)} edit={edits[c.id]} onToggle={(on) => onToggle(c.id, on)} onEdit={(t) => onEdit(c.id, t)} />
        ))}
      </ul>
    </div>
  );
}
