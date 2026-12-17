import { useMemo, useState, type FormEvent } from "react";
import { CalendarPlus, Trash2 } from "lucide-react";
import { Button } from "../ui/Button";
import { FormAlert } from "../ui/Alert";
import { Input, fieldClasses } from "../ui/Input";
import { TextArea } from "./TextArea";
import { ToggleSwitch } from "./ToggleSwitch";
import { cn } from "../../lib/cn";
import { errorMessage, fieldErrors } from "../../lib/errors";
import { COMMON_TIME_ZONES, formatSlot, fromLocalInput, isFuture, toLocalInput, viewerTimeZone, zoneLabel } from "../../lib/career/mentors";
import { MENTOR_LIMITS as L, SLOT_DURATIONS, type MentorProfileInput, type OwnMentorProfile, type SlotDuration } from "../../types/career/mentors";

type SlotRow = { key: number; local: string; durationMin: SlotDuration; booked: boolean };

const splitList = (s: string, max: number) =>
  s
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, max);

let rowKey = 0;

/** Create or edit the caller's mentor profile, including their bookable slots (entered in local time). */
export function MentorProfileForm({
  profile,
  suggestedName,
  onSubmit,
  pending,
  error,
}: {
  profile: OwnMentorProfile | null;
  suggestedName: string;
  onSubmit: (input: MentorProfileInput) => void;
  pending: boolean;
  error: unknown;
}) {
  const tz = viewerTimeZone();
  const [displayName, setDisplayName] = useState(profile?.displayName ?? suggestedName);
  const [headline, setHeadline] = useState(profile?.headline ?? "");
  const [expertise, setExpertise] = useState((profile?.expertise ?? []).join(", "));
  const [years, setYears] = useState(String(profile?.yearsExperience ?? 0));
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [languages, setLanguages] = useState((profile?.languages ?? ["English"]).join(", "));
  const [timezone, setTimezone] = useState(profile?.timezone ?? tz);
  const [meetingLink, setMeetingLink] = useState(profile?.meetingLink ?? "");
  const [active, setActive] = useState(profile?.active ?? true);
  const [slots, setSlots] = useState<SlotRow[]>(() =>
    (profile?.slots ?? []).filter((s) => isFuture(s.start)).map((s) => ({ key: rowKey++, local: toLocalInput(s.start), durationMin: s.durationMin, booked: s.booked })),
  );
  const pastCount = (profile?.slots ?? []).filter((s) => !isFuture(s.start)).length;
  const errors = fieldErrors(error);
  const zones = useMemo(() => [...new Set([tz, timezone, ...COMMON_TIME_ZONES])], [tz, timezone]);
  const [minLocal] = useState(() => toLocalInput(new Date(Date.now() + 60 * 60_000).toISOString()));

  function addSlot() {
    const last = slots[slots.length - 1];
    const base = last?.local ? new Date(new Date(last.local).getTime() + 24 * 60 * 60_000) : new Date(Date.now() + 24 * 60 * 60_000);
    if (!last) base.setHours(18, 0, 0, 0);
    setSlots((s) => [...s, { key: rowKey++, local: toLocalInput(base.toISOString()), durationMin: last?.durationMin ?? 30, booked: false }]);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    onSubmit({
      displayName: displayName.trim(),
      headline: headline.trim(),
      expertise: splitList(expertise, L.expertise),
      yearsExperience: Number(years) || 0,
      bio: bio.trim(),
      languages: splitList(languages, L.languages),
      timezone,
      slots: slots.flatMap((s) => {
        const start = fromLocalInput(s.local);
        return start ? [{ start, durationMin: s.durationMin }] : [];
      }),
      meetingLink: meetingLink.trim(),
      active,
    });
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <FormAlert message={error ? errorMessage(error) : null} />
      {errors.slots && (
        <p role="alert" className="rounded-lg bg-danger-soft p-3 text-sm text-danger">
          {errors.slots}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Name shown to mentees" value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={L.displayName} error={errors.displayName} required />
        <Input
          label="Years of experience"
          type="number"
          inputMode="numeric"
          min={0}
          max={60}
          value={years}
          onChange={(e) => setYears(e.target.value)}
          error={errors.yearsExperience}
        />
        <Input
          label="Headline"
          className="sm:col-span-2"
          value={headline}
          onChange={(e) => setHeadline(e.target.value)}
          maxLength={L.headline}
          error={errors.headline}
          placeholder="Frontend engineer, 3 yrs · happy to review portfolios"
          required
        />
        <Input
          label="What you can help with"
          className="sm:col-span-2"
          value={expertise}
          onChange={(e) => setExpertise(e.target.value)}
          error={errors.expertise}
          hint={`Comma-separated, up to ${L.expertise}. e.g. Resume review, React, System design`}
        />
        <Input label="Languages" value={languages} onChange={(e) => setLanguages(e.target.value)} error={errors.languages} hint="Comma-separated, e.g. English, Hindi" />
        <div>
          <label htmlFor="mentor-tz" className="mb-1.5 block text-sm font-medium text-fg">
            Your time zone
          </label>
          <select id="mentor-tz" value={timezone} onChange={(e) => setTimezone(e.target.value)} className={cn(fieldClasses, "border-border")}>
            {zones.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <TextArea id="mentor-bio" label="About you" value={bio} onChange={setBio} rows={4} max={L.bio} error={errors.bio} help="Your background and how you like to run sessions." />
        </div>
        <Input
          label="Meeting link"
          type="url"
          inputMode="url"
          className="sm:col-span-2"
          value={meetingLink}
          onChange={(e) => setMeetingLink(e.target.value)}
          error={errors.meetingLink}
          placeholder="https://meet.google.com/…"
          hint="Private. Only shown to a mentee after you accept their request."
          required
        />
      </div>

      <fieldset className="rounded-card border border-border p-4">
        <legend className="px-1 text-sm font-semibold text-fg">Open slots</legend>
        <p className="text-sm text-fg-muted">
          Times are in your time zone: {tz} ({zoneLabel()}). Mentees see them converted to theirs. Up to {L.slots} upcoming slots.
          {pastCount > 0 && ` ${pastCount} past ${pastCount === 1 ? "slot was" : "slots were"} removed.`}
        </p>
        {slots.length === 0 && <p className="mt-3 text-sm text-fg-muted">No slots yet. Add at least one so mentees can find you.</p>}
        <ul className="mt-3 space-y-2">
          {slots.map((s, i) => (
            <li key={s.key} className="flex flex-wrap items-end gap-2 rounded-lg bg-surface-2 p-2.5">
              <div className="min-w-0 flex-1 basis-48">
                <label htmlFor={`slot-${s.key}`} className="mb-1 block text-xs font-medium text-fg-muted">
                  Slot {i + 1} start {s.booked && <span className="text-warning">(booked)</span>}
                </label>
                <input
                  id={`slot-${s.key}`}
                  type="datetime-local"
                  value={s.local}
                  min={minLocal}
                  onChange={(e) => setSlots((all) => all.map((x) => (x.key === s.key ? { ...x, local: e.target.value } : x)))}
                  className={cn(fieldClasses, "border-border")}
                />
              </div>
              <div>
                <label htmlFor={`dur-${s.key}`} className="mb-1 block text-xs font-medium text-fg-muted">
                  Length
                </label>
                <select
                  id={`dur-${s.key}`}
                  value={s.durationMin}
                  onChange={(e) => setSlots((all) => all.map((x) => (x.key === s.key ? { ...x, durationMin: Number(e.target.value) as SlotDuration } : x)))}
                  className={cn(fieldClasses, "border-border")}
                >
                  {SLOT_DURATIONS.map((d) => (
                    <option key={d} value={d}>
                      {d} min
                    </option>
                  ))}
                </select>
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Remove slot ${i + 1}${s.local ? `, ${formatSlot(fromLocalInput(s.local) ?? new Date().toISOString())}` : ""}`}
                onClick={() => setSlots((all) => all.filter((x) => x.key !== s.key))}
              >
                <Trash2 className="h-4 w-4" aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
        <Button variant="secondary" size="sm" className="mt-3" disabled={slots.length >= L.slots} leftIcon={<CalendarPlus className="h-4 w-4" aria-hidden />} onClick={addSlot}>
          Add a slot
        </Button>
      </fieldset>

      <ToggleSwitch
        checked={active}
        onChange={setActive}
        label="List me in the mentor directory"
        description="Turn off to pause new bookings. Existing bookings stay as they are."
      />

      <div className="flex justify-end">
        <Button type="submit" loading={pending}>
          {profile ? "Save profile" : "Become a mentor"}
        </Button>
      </div>
    </form>
  );
}
