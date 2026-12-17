import { useEffect, useRef, type KeyboardEvent } from "react";
import { cn } from "../../lib/cn";
import { addDays, addMonths, dayKey, formatDayLong, monthGrid, sameDay, WEEKDAYS, WEEKDAYS_LONG } from "../../lib/career/calendar";
import { EVENT_TYPE_LABELS, type CalendarEvent } from "../../types/career/events";

/**
 * Month grid (WAI-ARIA grid pattern). One day is in the tab order; arrow keys move by day/week,
 * Home/End to the week's start/end, PageUp/PageDown by month. Enter/Space selects the day.
 * Hidden below `sm`: the page shows a list of the month's days instead.
 */
export function MonthCalendar({
  month,
  selected,
  today,
  eventsByDay,
  onSelect,
  onFocusDay,
  className,
}: {
  month: Date;
  selected: Date;
  today: Date;
  eventsByDay: Map<string, CalendarEvent[]>;
  onSelect: (d: Date) => void;
  /** Moving focus outside the shown month changes the month. */
  onFocusDay: (d: Date) => void;
  className?: string;
}) {
  const weeks = monthGrid(month);
  const gridRef = useRef<HTMLDivElement>(null);
  const focusPending = useRef(false);

  // After keyboard navigation, move DOM focus to the newly selected day.
  useEffect(() => {
    if (!focusPending.current) return;
    focusPending.current = false;
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-day="${dayKey(selected)}"]`)?.focus();
  }, [selected, month]);

  function onKeyDown(e: KeyboardEvent, d: Date) {
    const dow = (d.getDay() + 6) % 7;
    const next: Record<string, Date> = {
      ArrowRight: addDays(d, 1),
      ArrowLeft: addDays(d, -1),
      ArrowDown: addDays(d, 7),
      ArrowUp: addDays(d, -7),
      Home: addDays(d, -dow),
      End: addDays(d, 6 - dow),
      PageDown: addMonths(d, 1),
      PageUp: addMonths(d, -1),
    };
    const target = next[e.key];
    if (!target) return;
    e.preventDefault();
    focusPending.current = true;
    onFocusDay(target);
  }

  return (
    <div ref={gridRef} role="grid" aria-label="Month calendar" className={cn("w-full", className)}>
      <div role="row" className="grid grid-cols-7 border-b border-border">
        {WEEKDAYS.map((w, i) => (
          <div key={w} role="columnheader" className="py-2 text-center text-xs font-medium text-fg-muted">
            <abbr title={WEEKDAYS_LONG[i]} className="no-underline">
              {w}
            </abbr>
          </div>
        ))}
      </div>
      {weeks.map((week) => (
        <div role="row" key={dayKey(week[0]!)} className="grid grid-cols-7">
          {week.map((d) => {
            const k = dayKey(d);
            const events = eventsByDay.get(k) ?? [];
            const inMonth = d.getMonth() === month.getMonth();
            const isSelected = sameDay(d, selected);
            const isToday = sameDay(d, today);
            return (
              <div role="gridcell" key={k} aria-selected={isSelected} className="min-w-0 border-b border-r border-border first:border-l">
                <button
                  type="button"
                  data-day={k}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => onSelect(d)}
                  onKeyDown={(e) => onKeyDown(e, d)}
                  aria-label={`${formatDayLong(d)}${isToday ? ", today" : ""}${events.length ? `, ${events.length} ${events.length === 1 ? "event" : "events"}` : ""}`}
                  className={cn(
                    "flex h-24 w-full flex-col items-stretch gap-1 p-1.5 text-left transition-colors focus-visible:relative focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-ring",
                    inMonth ? "bg-surface hover:bg-surface-2" : "bg-surface-2/50 text-fg-subtle hover:bg-surface-2",
                    isSelected && "bg-accent-soft hover:bg-accent-soft",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-6 w-6 items-center justify-center rounded-full text-xs tabular-nums",
                      isToday ? "bg-accent font-semibold text-accent-fg" : inMonth ? "text-fg" : "text-fg-subtle",
                    )}
                    aria-hidden
                  >
                    {d.getDate()}
                  </span>
                  <span className="flex min-w-0 flex-col gap-0.5" aria-hidden>
                    {events.slice(0, 2).map((ev) => (
                      <span
                        key={ev.id}
                        title={`${EVENT_TYPE_LABELS[ev.type]}: ${ev.title}`}
                        className={cn(
                          "truncate rounded px-1 py-0.5 text-[11px] leading-tight",
                          ev.source === "own" ? "bg-accent-soft text-accent-text" : "bg-surface-2 text-fg-muted",
                        )}
                      >
                        {ev.title}
                      </span>
                    ))}
                    {events.length > 2 && <span className="px-1 text-[11px] text-fg-muted">+{events.length - 2} more</span>}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
