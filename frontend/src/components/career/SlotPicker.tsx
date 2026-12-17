import { cn } from "../../lib/cn";
import { formatTime, groupSlotsByDay, viewerTimeZone, zoneLabel } from "../../lib/career/mentors";
import type { MentorSlot } from "../../types/career/mentors";

/**
 * Open slots grouped by day in the viewer's local time. Native radio inputs inside a fieldset,
 * so arrow keys move between options and screen readers announce the group.
 */
export function SlotPicker({ slots, value, onChange, name }: { slots: MentorSlot[]; value: string | null; onChange: (start: string) => void; name: string }) {
  const tz = viewerTimeZone();
  const groups = groupSlotsByDay(slots, tz);
  return (
    <fieldset>
      <legend className="text-sm font-medium text-fg">Pick a time</legend>
      <p className="mt-0.5 text-sm text-fg-muted">
        Shown in your time zone: {tz} ({zoneLabel()})
      </p>
      <div className="mt-3 space-y-4">
        {groups.map((g) => (
          <div key={g.key} role="group" aria-label={g.label}>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-fg-subtle">{g.label}</p>
            <div className="flex flex-wrap gap-2">
              {g.slots.map((s) => {
                const checked = value === s.start;
                return (
                  <label
                    key={s.start}
                    className={cn(
                      "relative inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-2 text-sm transition-colors",
                      "has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-brand/20",
                      checked ? "border-transparent bg-accent text-accent-fg" : "border-border bg-surface text-fg hover:border-border-strong",
                    )}
                  >
                    <input type="radio" name={name} value={s.start} checked={checked} onChange={() => onChange(s.start)} className="sr-only" />
                    <span className="font-medium tabular-nums">{formatTime(s.start, tz)}</span>
                    <span className={checked ? "text-accent-fg/80" : "text-fg-muted"}>{s.durationMin} min</span>
                  </label>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </fieldset>
  );
}
