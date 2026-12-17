import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { Button } from "../ui/Button";
import { FormAlert } from "../ui/Alert";
import { Input, fieldClasses } from "../ui/Input";
import { useSaveEvent } from "../../hooks/career/useEvents";
import { useToast } from "../../hooks/useToast";
import { errorMessage, fieldErrors } from "../../lib/errors";
import { cn } from "../../lib/cn";
import { fromDateTimeInput, toDateTimeInput } from "../../lib/career/calendar";
import { EVENT_TYPE_LABELS, EVENT_TYPES, type CalendarEvent, type EventType } from "../../types/career/events";

type Form = { title: string; type: EventType; start: string; end: string; location: string; url: string; notes: string; remind: string };

const fromEvent = (e: CalendarEvent | undefined, day: Date): Form => {
  const defaultStart = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 10, 0);
  return {
    title: e?.title ?? "",
    type: e?.type ?? "other",
    start: toDateTimeInput(e?.startsAt ?? defaultStart.toISOString()),
    end: toDateTimeInput(e?.endsAt ?? null),
    location: e?.location ?? "",
    url: e?.url ?? "",
    notes: e?.notes ?? "",
    remind: toDateTimeInput(e?.remindAt ?? null),
  };
};

/** Add / edit one of the user's own events in a native modal <dialog>. Mount only while open. */
export function EventDialog({ event, day, onClose }: { event?: CalendarEvent; day: Date; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [form, setForm] = useState<Form>(() => fromEvent(event, day));
  const [localError, setLocalError] = useState<string | null>(null);
  const save = useSaveEvent();
  const toast = useToast();
  const errors = fieldErrors(save.error);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (typeof dialog.showModal === "function" && !dialog.open) dialog.showModal();
    else dialog.setAttribute("open", "");
    return () => {
      if (dialog.open && typeof dialog.close === "function") dialog.close();
    };
  }, []);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLocalError(null);
    const startsAt = fromDateTimeInput(form.start);
    if (!form.title.trim()) return setLocalError("Give the event a title.");
    if (!startsAt) return setLocalError("Pick a start date and time.");
    if (form.url && !/^https:\/\//i.test(form.url.trim())) return setLocalError("Links must start with https://.");
    save.mutate(
      {
        id: event?.id,
        input: {
          title: form.title.trim(),
          type: form.type,
          startsAt,
          endsAt: fromDateTimeInput(form.end),
          location: form.location.trim(),
          url: form.url.trim(),
          notes: form.notes,
          remindAt: fromDateTimeInput(form.remind),
        },
      },
      { onSuccess: () => (toast(event ? "Event updated" : "Event added"), onClose()) },
    );
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="m-auto w-[calc(100%-1.5rem)] max-w-xl rounded-card border border-border bg-surface p-0 text-fg shadow-pop backdrop:bg-fg/40 backdrop:backdrop-blur-sm"
    >
      <form onSubmit={onSubmit} noValidate className="max-h-[85dvh] overflow-y-auto p-5 sm:p-6">
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2 id={titleId} className="text-lg font-semibold tracking-tight">
            {event ? "Edit event" : "Add an event"}
          </h2>
          <Button variant="ghost" size="icon" aria-label="Close" onClick={onClose} className="-mr-2 -mt-2">
            <X className="h-4 w-4" aria-hidden />
          </Button>
        </div>

        <FormAlert message={localError ?? errorMessage(save.error)} />

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Title"
            value={form.title}
            onChange={(e) => set("title", e.target.value)}
            error={errors.title}
            maxLength={160}
            required
            className="sm:col-span-2"
          />
          <div>
            <label htmlFor={`${titleId}-type`} className="mb-1.5 block text-sm font-medium text-fg">
              Type
            </label>
            <select
              id={`${titleId}-type`}
              value={form.type}
              onChange={(e) => set("type", e.target.value as EventType)}
              className={cn(fieldClasses, "border-border")}
            >
              {EVENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {EVENT_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>
          <Input label="Location" value={form.location} onChange={(e) => set("location", e.target.value)} error={errors.location} maxLength={200} hint="City, venue or 'Online'" />
          <Input label="Starts" type="datetime-local" value={form.start} onChange={(e) => set("start", e.target.value)} error={errors.startsAt} required />
          <Input label="Ends (optional)" type="datetime-local" value={form.end} onChange={(e) => set("end", e.target.value)} error={errors.endsAt} min={form.start || undefined} />
          <Input
            label="Link (optional)"
            type="url"
            inputMode="url"
            placeholder="https://"
            value={form.url}
            onChange={(e) => set("url", e.target.value)}
            error={errors.url}
            className="sm:col-span-2"
          />
          <Input
            label="Remind me (optional)"
            type="datetime-local"
            value={form.remind}
            onChange={(e) => set("remind", e.target.value)}
            error={errors.remindAt}
            hint="Included as an alarm when you add the calendar to your phone or Google Calendar."
            className="sm:col-span-2"
          />
          <div className="sm:col-span-2">
            <label htmlFor={`${titleId}-notes`} className="mb-1.5 block text-sm font-medium text-fg">
              Notes
            </label>
            <textarea
              id={`${titleId}-notes`}
              rows={3}
              maxLength={4000}
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
              className={cn(fieldClasses, "border-border")}
            />
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={save.isPending}>
            {event ? "Save changes" : "Add event"}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
