import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Flag } from "lucide-react";
import { Button } from "../ui/Button";
import { cn } from "../../lib/cn";

const REASONS = ["Spam or advertising", "Rude or harassing", "Shares personal contact details", "Misleading or scam", "Off-topic"] as const;

/**
 * "Report" disclosure: a small panel with reasons. Escape or Cancel closes it and returns focus.
 * After a report the button shows "Reported" and stays disabled.
 */
export function ReportMenu({
  onReport,
  reported,
  pending = false,
  what,
}: {
  onReport: (reason: string) => void;
  reported: boolean;
  pending?: boolean;
  /** "post" or "reply", used in labels. */
  what: string;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string>(REASONS[0]);
  const [other, setOther] = useState("");
  const panelId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const firstRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) firstRef.current?.focus();
  }, [open]);

  const close = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  function submit(e: FormEvent) {
    e.preventDefault();
    const text = other.trim() ? `${reason}: ${other.trim()}` : reason;
    onReport(text.slice(0, 300));
    setOpen(false);
  }

  if (reported) {
    return (
      <span className="inline-flex h-8 items-center gap-1.5 px-2 text-xs text-fg-subtle">
        <Flag className="h-3.5 w-3.5" aria-hidden /> Reported
      </span>
    );
  }

  return (
    <div className="relative">
      <Button
        ref={triggerRef}
        variant="ghost"
        size="sm"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => (open ? close() : setOpen(true))}
        loading={pending}
        leftIcon={<Flag className="h-3.5 w-3.5" aria-hidden />}
        className="h-8 px-2 text-xs"
      >
        Report
      </Button>
      {open && (
        <form
          id={panelId}
          onSubmit={submit}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              close();
            }
          }}
          className="fixed inset-x-4 bottom-4 z-30 rounded-card border border-border bg-surface p-4 shadow-pop sm:absolute sm:inset-x-auto sm:bottom-auto sm:right-0 sm:mt-1 sm:w-72"
        >
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-fg">Why are you reporting this {what}?</legend>
            <div className="space-y-1.5">
              {REASONS.map((r, i) => (
                <label key={r} className="flex cursor-pointer items-start gap-2 text-sm text-fg">
                  <input
                    ref={i === 0 ? firstRef : undefined}
                    type="radio"
                    name={`${panelId}-reason`}
                    value={r}
                    checked={reason === r}
                    onChange={() => setReason(r)}
                    className="mt-0.5 accent-accent"
                  />
                  {r}
                </label>
              ))}
            </div>
          </fieldset>
          <label htmlFor={`${panelId}-other`} className="mt-3 block text-xs font-medium text-fg-muted">
            Anything else? (optional)
          </label>
          <input
            id={`${panelId}-other`}
            value={other}
            maxLength={200}
            onChange={(e) => setOther(e.target.value)}
            className={cn("mt-1 w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-sm text-fg focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/20")}
          />
          <p className="mt-2 text-xs text-fg-subtle">Anything reported by 3 people is hidden until it's reviewed.</p>
          <div className="mt-3 flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" size="sm">
              Report
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
