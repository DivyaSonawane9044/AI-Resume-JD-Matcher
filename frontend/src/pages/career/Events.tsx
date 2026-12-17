import { useMemo, useState } from "react";
import { Link } from "react-router";
import { CalendarDays, CalendarPlus, ChevronLeft, ChevronRight, Compass, Download, ExternalLink, List, MapPin, Pencil, Plus, Trash } from "lucide-react";
import { Container, PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/Button";
import { buttonClasses } from "../../components/ui/buttonStyles";
import { Badge } from "../../components/ui/Badge";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { Skeleton } from "../../components/ui/Skeleton";
import { TabPanel, Tabs } from "../../components/ui/Tabs";
import { Divya } from "../../components/divya/Divya";
import { MonthCalendar } from "../../components/career/MonthCalendar";
import { EventDialog } from "../../components/career/EventDialog";
import { useDeleteEvent, useEventPlatforms, useEvents } from "../../hooks/career/useEvents";
import { useToast } from "../../hooks/useToast";
import { API_BASE } from "../../lib/api";
import { addDays, addMonths, dayKey, formatDayLong, formatMonth, formatTime, groupByDay, monthGrid, startOfMonth } from "../../lib/career/calendar";
import { EVENT_TYPE_LABELS, type CalendarEvent } from "../../types/career/events";

type Tab = "calendar" | "agenda" | "discover";
type DialogState = { event?: CalendarEvent; day: Date } | null;

const SOURCE_LABEL: Record<CalendarEvent["source"], string> = { own: "Your event", tracker: "From your tracker", roadmap: "From your roadmap" };

export default function Events() {
  const [tab, setTab] = useState<Tab>("calendar");
  const [dialog, setDialog] = useState<DialogState>(null);
  const [selected, setSelected] = useState(() => new Date());

  return (
    <Container>
      <PageHeader
        title="Events"
        description="Interviews, deadlines, hackathons and study blocks in one calendar. Dates from your tracker and roadmap appear here automatically."
        actions={
          <>
            <a href={`${API_BASE}/events/ics`} download="career-calendar.ics" className={buttonClasses({ variant: "secondary" })}>
              <Download className="h-4 w-4" aria-hidden />
              <span>
                Add to calendar<span className="sr-only"> (download .ics file of upcoming events)</span>
              </span>
            </a>
            <Button leftIcon={<Plus className="h-4 w-4" aria-hidden />} onClick={() => setDialog({ day: selected })}>
              Add event
            </Button>
          </>
        }
      />

      <Tabs<Tab>
        idPrefix="events"
        label="Event views"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "calendar", label: "Calendar", icon: <CalendarDays className="h-4 w-4" aria-hidden /> },
          { id: "agenda", label: "Agenda", icon: <List className="h-4 w-4" aria-hidden /> },
          { id: "discover", label: "Discover", icon: <Compass className="h-4 w-4" aria-hidden /> },
        ]}
        className="mb-6"
      />

      {tab === "calendar" && (
        <TabPanel idPrefix="events" id="calendar">
          <CalendarTab selected={selected} onSelect={setSelected} onAdd={(day) => setDialog({ day })} onEdit={(event) => setDialog({ event, day: new Date(event.startsAt) })} />
        </TabPanel>
      )}
      {tab === "agenda" && (
        <TabPanel idPrefix="events" id="agenda">
          <AgendaTab onEdit={(event) => setDialog({ event, day: new Date(event.startsAt) })} onAdd={() => setDialog({ day: new Date() })} />
        </TabPanel>
      )}
      {tab === "discover" && (
        <TabPanel idPrefix="events" id="discover">
          <DiscoverTab />
        </TabPanel>
      )}

      {dialog && <EventDialog event={dialog.event} day={dialog.day} onClose={() => setDialog(null)} />}
    </Container>
  );
}

/* ─── Calendar ──────────────────────────────────────────────────────────────── */

function CalendarTab({
  selected,
  onSelect,
  onAdd,
  onEdit,
}: {
  selected: Date;
  onSelect: (d: Date) => void;
  onAdd: (d: Date) => void;
  onEdit: (e: CalendarEvent) => void;
}) {
  const month = startOfMonth(selected);
  const [today] = useState(() => new Date());
  const weeks = monthGrid(month);
  const from = weeks[0]![0]!;
  const to = addDays(weeks[weeks.length - 1]![6]!, 1);
  const { data: events = [], isPending, isError } = useEvents(from.toISOString(), to.toISOString());
  const byDay = useMemo(() => groupByDay(events), [events]);
  const dayEvents = byDay.get(dayKey(selected)) ?? [];
  const monthDays = [...byDay.entries()].filter(([k]) => k.startsWith(dayKey(month).slice(0, 7))).sort(([a], [b]) => a.localeCompare(b));

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <Card className="min-w-0 p-3 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-fg" aria-live="polite">
            {formatMonth(month)}
          </h2>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" aria-label="Previous month" onClick={() => onSelect(addMonths(selected, -1))}>
              <ChevronLeft className="h-4 w-4" aria-hidden />
            </Button>
            <Button variant="secondary" size="sm" onClick={() => onSelect(new Date())}>
              Today
            </Button>
            <Button variant="ghost" size="icon" aria-label="Next month" onClick={() => onSelect(addMonths(selected, 1))}>
              <ChevronRight className="h-4 w-4" aria-hidden />
            </Button>
          </div>
        </div>
        {isError && (
          <p role="alert" className="mb-3 text-sm text-danger">
            Couldn't load events. Refresh to try again.
          </p>
        )}
        <MonthCalendar
          month={month}
          selected={selected}
          today={today}
          eventsByDay={byDay}
          onSelect={onSelect}
          onFocusDay={onSelect}
          className="hidden sm:block"
        />
        <p className="mt-2 hidden text-xs text-fg-muted sm:block">Use the arrow keys to move between days, Page Up/Down to change month.</p>

        {/* Small screens: the month as a list. */}
        <div className="sm:hidden">
          {isPending ? (
            <Skeleton className="h-32" />
          ) : monthDays.length ? (
            <ul className="space-y-4">
              {monthDays.map(([k, evs]) => (
                <li key={k}>
                  <h3 className="text-sm font-medium text-fg">{formatDayLong(new Date(`${k}T00:00:00`))}</h3>
                  <ul className="mt-2 space-y-2">
                    {evs.map((ev) => (
                      <EventItem key={ev.id} event={ev} onEdit={onEdit} />
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-center text-sm text-fg-muted">Nothing this month.</p>
          )}
        </div>
      </Card>

      <section aria-labelledby="day-heading" className="hidden min-w-0 sm:block">
        <div className="flex items-center justify-between gap-2">
          <h2 id="day-heading" className="text-sm font-semibold text-fg">
            {formatDayLong(selected)}
          </h2>
          <Button variant="ghost" size="sm" leftIcon={<CalendarPlus className="h-4 w-4" aria-hidden />} onClick={() => onAdd(selected)}>
            Add<span className="sr-only"> event on {formatDayLong(selected)}</span>
          </Button>
        </div>
        {dayEvents.length ? (
          <ul className="mt-3 space-y-2">
            {dayEvents.map((ev) => (
              <EventItem key={ev.id} event={ev} onEdit={onEdit} />
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-fg-muted">Nothing on this day.</p>
        )}
      </section>
    </div>
  );
}

/* ─── Agenda ────────────────────────────────────────────────────────────────── */

function AgendaTab({ onEdit, onAdd }: { onEdit: (e: CalendarEvent) => void; onAdd: () => void }) {
  const [range] = useState(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return { from: start.toISOString(), to: addDays(start, 120).toISOString() };
  });
  const { data: events = [], isPending, isError } = useEvents(range.from, range.to);
  const groups = useMemo(() => [...groupByDay(events).entries()].sort(([a], [b]) => a.localeCompare(b)), [events]);

  if (isPending) return <Skeleton className="h-48" />;
  if (isError)
    return (
      <p role="alert" className="text-sm text-danger">
        Couldn't load events. Refresh to try again.
      </p>
    );
  if (!groups.length)
    return (
      <EmptyState
        illustration={<Divya mood="encouraging" size={88} decorative />}
        title="Nothing coming up"
        description="Add an interview, a hackathon or a study block. Reminders from your tracker and weeks from your roadmap show up here too."
        action={
          <Button leftIcon={<Plus className="h-4 w-4" aria-hidden />} onClick={onAdd}>
            Add event
          </Button>
        }
      />
    );
  return (
    <div className="space-y-6">
      <p className="text-sm text-fg-muted">The next 120 days.</p>
      {groups.map(([k, evs]) => (
        <section key={k} aria-labelledby={`agenda-${k}`}>
          <h2 id={`agenda-${k}`} className="text-sm font-semibold text-fg">
            {formatDayLong(new Date(`${k}T00:00:00`))}
          </h2>
          <ul className="mt-2 space-y-2">
            {evs.map((ev) => (
              <EventItem key={ev.id} event={ev} onEdit={onEdit} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/* ─── One event ─────────────────────────────────────────────────────────────── */

function EventItem({ event, onEdit }: { event: CalendarEvent; onEdit: (e: CalendarEvent) => void }) {
  const del = useDeleteEvent();
  const toast = useToast();
  const multiDay = event.endsAt && dayKey(new Date(event.endsAt)) !== dayKey(new Date(event.startsAt));

  return (
    <li className="rounded-lg border border-border bg-surface p-3">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={event.source === "own" ? "accent" : "neutral"}>{EVENT_TYPE_LABELS[event.type]}</Badge>
            <span className="text-xs tabular-nums text-fg-muted">
              {event.source === "roadmap" ? "All week" : formatTime(event.startsAt)}
              {multiDay && event.source !== "roadmap" ? ` until ${new Date(event.endsAt!).toLocaleDateString(undefined, { day: "numeric", month: "short" })}` : ""}
            </span>
          </div>
          <p className="mt-1 break-words text-sm font-medium text-fg">{event.title}</p>
          {event.location && (
            <p className="mt-1 flex items-center gap-1 text-xs text-fg-muted">
              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span className="truncate">{event.location}</span>
            </p>
          )}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            {event.url && (
              <a href={event.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-accent-text underline-offset-4 hover:underline">
                Open link <ExternalLink className="h-3 w-3" aria-hidden />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            )}
            {event.readOnly && event.link ? (
              <Link to={event.link} className="text-fg-muted underline-offset-4 hover:text-fg hover:underline">
                {SOURCE_LABEL[event.source]}
              </Link>
            ) : null}
          </div>
        </div>
        {!event.readOnly && (
          <div className="flex shrink-0 gap-1">
            <Button variant="ghost" size="icon" aria-label={`Edit ${event.title}`} onClick={() => onEdit(event)}>
              <Pencil className="h-4 w-4" aria-hidden />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Delete ${event.title}`}
              disabled={del.isPending}
              onClick={() => {
                if (!window.confirm(`Delete "${event.title}"?`)) return;
                del.mutate(event.id, { onSuccess: () => toast("Event deleted"), onError: () => toast("Couldn't delete that event.", "error") });
              }}
            >
              <Trash className="h-4 w-4" aria-hidden />
            </Button>
          </div>
        )}
      </div>
    </li>
  );
}

/* ─── Discover ──────────────────────────────────────────────────────────────── */

function DiscoverTab() {
  const { data: platforms = [], isPending } = useEventPlatforms();
  return (
    <div>
      <p className="max-w-2xl text-sm text-fg-muted">
        Where students find hackathons, webinars and meetups. These are links to the platforms themselves; we don't list individual events, so check dates and
        eligibility on each site, then add the ones you join to your calendar.
      </p>
      {isPending ? (
        <Skeleton className="mt-4 h-48" />
      ) : (
        <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {platforms.map((p) => (
            <li key={p.id} className="flex min-w-0 flex-col rounded-card border border-border bg-surface p-4 shadow-card">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-fg">{p.name}</h3>
                <Badge>{p.region}</Badge>
              </div>
              <p className="mt-1 flex-1 text-sm text-fg-muted">{p.description}</p>
              <p className="mt-2 text-xs text-fg-subtle">{p.kinds.map((k) => k[0]!.toUpperCase() + k.slice(1)).join(" · ")}</p>
              <a
                href={p.url}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClasses({ variant: "secondary", size: "sm", className: "mt-3 self-start" })}
              >
                Visit {p.name}
                <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
