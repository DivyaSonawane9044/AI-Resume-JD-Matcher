import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import { durations, ease } from "../../lib/motion";
import {
  LANGUAGE_PROFICIENCY_OPTIONS,
  emptyAward,
  emptyCertification,
  emptyEducation,
  emptyEntry,
  emptyLanguage,
  emptyPosition,
  emptyProject,
  type FieldErrors,
} from "../../lib/profile";
import type { Award, Certification, Education, Entry, Language, LanguageProficiency, Position, Project } from "../../types/profile";
import { Checkbox, MonthField, NumberField, SelectField, TextareaField } from "./fields";
import { SkillTagInput } from "./TagInput";

let nextKey = 0;

type ListProps<T> = {
  title: string;
  items: T[];
  onChange: (items: T[]) => void;
  makeEmpty: () => T;
  addLabel: string;
  /** Short heading for each card, e.g. "Engineer at Acme". */
  summary: (item: T, index: number) => string;
  renderItem: (item: T, update: (patch: Partial<T>) => void, index: number) => ReactNode;
  emptyText?: string;
  max?: number;
};

/** Repeatable entries (experience, education, projects…): add, remove, reorder, edit in place. */
export function RepeatableList<T>({ title, items, onChange, makeEmpty, addLabel, summary, renderItem, emptyText, max = 20 }: ListProps<T>) {
  // Stable keys per card, so animations and focus survive removing or moving other cards.
  const [stored, setKeys] = useState<number[]>(() => items.map(() => nextKey++));
  let keys = stored;
  if (keys.length !== items.length) {
    // Items were added or replaced from outside (e.g. "Add", or an import): adjust during render.
    keys = keys.length < items.length ? [...keys, ...Array.from({ length: items.length - keys.length }, () => nextKey++)] : keys.slice(0, items.length);
    setKeys(keys);
  }

  const update = (i: number, patch: Partial<T>) => onChange(items.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  const remove = (i: number) => {
    setKeys(keys.filter((_, j) => j !== i));
    onChange(items.filter((_, j) => j !== i));
  };
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    const nextKeys = [...keys];
    [next[i], next[j]] = [next[j]!, next[i]!];
    [nextKeys[i], nextKeys[j]] = [nextKeys[j]!, nextKeys[i]!];
    setKeys(nextKeys);
    onChange(next);
  };

  return (
    <section aria-label={title} className="space-y-3">
      <h3 className="text-sm font-semibold text-fg">{title}</h3>
      {!items.length && emptyText && <p className="rounded-lg border border-dashed border-border px-4 py-3 text-sm text-fg-muted">{emptyText}</p>}
      <ul className="space-y-3">
        <AnimatePresence initial={false}>
          {items.map((item, i) => {
            const label = summary(item, i) || `${title} ${i + 1}`;
            return (
              <motion.li
                key={keys[i]}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: durations.base, ease }}
                className="rounded-xl border border-border bg-surface-2/50 p-4"
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <p className="min-w-0 truncate text-sm font-medium text-fg">{label}</p>
                  <div className="flex shrink-0 gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${label} up`}>
                      <ArrowUp className="h-4 w-4" aria-hidden />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => move(i, 1)}
                      disabled={i === items.length - 1}
                      aria-label={`Move ${label} down`}
                    >
                      <ArrowDown className="h-4 w-4" aria-hidden />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 hover:text-danger" onClick={() => remove(i)} aria-label={`Remove ${label}`}>
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </Button>
                  </div>
                </div>
                {renderItem(item, (patch) => update(i, patch), i)}
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
      {items.length < max && (
        <Button variant="secondary" size="sm" leftIcon={<Plus className="h-4 w-4" aria-hidden />} onClick={() => onChange([...items, makeEmpty()])}>
          {addLabel}
        </Button>
      )}
    </section>
  );
}

/** Editable list of one-line items (bullet points, achievements). */
export function LineListEditor({
  label,
  items,
  onChange,
  addLabel,
  placeholder,
  max = 12,
}: {
  label: string;
  items: string[];
  onChange: (items: string[]) => void;
  addLabel: string;
  placeholder?: string;
  max?: number;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1.5 text-sm font-medium text-fg">{label}</legend>
      {items.map((line, i) => (
        <div key={i} className="flex items-start gap-2">
          <textarea
            aria-label={`${label} ${i + 1}`}
            value={line}
            rows={1}
            maxLength={400}
            placeholder={placeholder}
            onChange={(e) => onChange(items.map((l, j) => (j === i ? e.target.value : l)))}
            className="min-h-10 w-full resize-y rounded-lg border border-border bg-surface px-3 py-2 text-sm text-fg placeholder:text-fg-subtle focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/20"
          />
          <Button variant="ghost" size="icon" className="h-10 w-10 shrink-0" onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label={`Remove ${label} ${i + 1}`}>
            <Trash2 className="h-4 w-4" aria-hidden />
          </Button>
        </div>
      ))}
      {items.length < max && (
        <Button variant="ghost" size="sm" leftIcon={<Plus className="h-4 w-4" aria-hidden />} onClick={() => onChange([...items, ""])}>
          {addLabel}
        </Button>
      )}
    </fieldset>
  );
}

/* ─── Section editors ──────────────────────────────────────────────────────── */

type SectionProps<T> = { items: T[]; onChange: (items: T[]) => void; errors?: FieldErrors; prefix: string; title: string };

export function EntryListEditor({ items, onChange, errors = {}, prefix, title, kind = "role" }: SectionProps<Entry> & { kind?: "role" | "internship" }) {
  const noun = kind === "internship" ? "internship" : "role";
  return (
    <RepeatableList
      title={title}
      items={items}
      onChange={onChange}
      makeEmpty={emptyEntry}
      addLabel={`Add ${noun}`}
      emptyText={`No ${noun}s added yet.`}
      summary={(e) => [e.title, e.company].filter(Boolean).join(" at ")}
      renderItem={(e, update, i) => {
        const err = (f: string) => errors[`${prefix}.${i}.${f}`];
        return (
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Title" value={e.title} maxLength={120} onChange={(ev) => update({ title: ev.target.value })} error={err("title")} />
            <Input
              label={kind === "internship" ? "Organisation" : "Company"}
              value={e.company}
              maxLength={120}
              onChange={(ev) => update({ company: ev.target.value })}
              error={err("company")}
            />
            <Input label="Location" value={e.location} maxLength={120} onChange={(ev) => update({ location: ev.target.value })} className="sm:col-span-2" />
            <MonthField label="Start" value={e.startDate} onChange={(v) => update({ startDate: v })} error={err("startDate")} />
            <MonthField
              label="End"
              value={e.current ? "" : (e.endDate ?? "")}
              onChange={(v) => update({ endDate: v || null })}
              disabled={e.current}
              error={err("endDate")}
            />
            <Checkbox
              className="sm:col-span-2"
              label={kind === "internship" ? "I'm doing this internship now" : "I currently work here"}
              checked={e.current}
              onChange={(current) => update({ current, endDate: current ? null : e.endDate })}
            />
            <div className="sm:col-span-2">
              <LineListEditor
                label="Key points"
                items={e.bullets}
                onChange={(bullets) => update({ bullets })}
                addLabel="Add a point"
                placeholder="What you did and the result"
              />
            </div>
          </div>
        );
      }}
    />
  );
}

export function EducationListEditor({ items, onChange, errors = {}, prefix, title }: SectionProps<Education>) {
  return (
    <RepeatableList
      title={title}
      items={items}
      onChange={onChange}
      makeEmpty={emptyEducation}
      addLabel="Add education"
      emptyText="No education added yet."
      summary={(e) => [e.qualification, e.institution].filter(Boolean).join(", ")}
      renderItem={(e, update, i) => {
        const err = (f: string) => errors[`${prefix}.${i}.${f}`];
        return (
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Qualification"
              placeholder="e.g. B.Tech Computer Science"
              value={e.qualification}
              maxLength={120}
              onChange={(ev) => update({ qualification: ev.target.value })}
              error={err("qualification")}
            />
            <Input
              label="Institution"
              value={e.institution}
              maxLength={160}
              onChange={(ev) => update({ institution: ev.target.value })}
              error={err("institution")}
            />
            <NumberField
              label="Graduation year"
              value={e.graduationYear}
              min={1950}
              max={new Date().getFullYear() + 8}
              onChange={(graduationYear) => update({ graduationYear })}
              error={err("graduationYear")}
            />
            <Input label="Grade (optional)" placeholder="e.g. 8.4 CGPA" value={e.grade} maxLength={40} onChange={(ev) => update({ grade: ev.target.value })} />
          </div>
        );
      }}
    />
  );
}

export function CertificationListEditor({ items, onChange, errors = {}, prefix, title }: SectionProps<Certification>) {
  return (
    <RepeatableList
      title={title}
      items={items}
      onChange={onChange}
      makeEmpty={emptyCertification}
      addLabel="Add certification"
      summary={(c) => c.name}
      renderItem={(c, update, i) => {
        const err = (f: string) => errors[`${prefix}.${i}.${f}`];
        return (
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Name" value={c.name} maxLength={160} onChange={(ev) => update({ name: ev.target.value })} error={err("name")} />
            <Input label="Issuer" value={c.issuer} maxLength={120} onChange={(ev) => update({ issuer: ev.target.value })} />
            <NumberField label="Year" value={c.year} min={1950} max={new Date().getFullYear() + 8} onChange={(year) => update({ year })} error={err("year")} />
            <Input label="Credential link" type="url" placeholder="https://" value={c.url} onChange={(ev) => update({ url: ev.target.value })} error={err("url")} />
          </div>
        );
      }}
    />
  );
}

export function ProjectListEditor({ items, onChange, errors = {}, prefix, title }: SectionProps<Project>) {
  return (
    <RepeatableList
      title={title}
      items={items}
      onChange={onChange}
      makeEmpty={emptyProject}
      addLabel="Add project"
      emptyText="No projects added yet."
      summary={(p) => p.name}
      renderItem={(p, update, i) => {
        const err = (f: string) => errors[`${prefix}.${i}.${f}`];
        return (
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Project name" value={p.name} maxLength={120} onChange={(ev) => update({ name: ev.target.value })} error={err("name")} />
            <Input label="Link" type="url" placeholder="https://" value={p.url} onChange={(ev) => update({ url: ev.target.value })} error={err("url")} />
            <TextareaField
              label="Description"
              className="sm:col-span-2"
              value={p.description}
              maxLength={2000}
              onChange={(ev) => update({ description: ev.target.value })}
            />
            <SkillTagInput label="Tech used" className="sm:col-span-2" value={p.tech} onChange={(tech) => update({ tech })} />
          </div>
        );
      }}
    />
  );
}

/** Achievements as a simple list of lines. */
export function AchievementsEditor({ items, onChange }: { items: string[]; onChange: (items: string[]) => void }) {
  return <LineListEditor label="Achievements" items={items} onChange={onChange} addLabel="Add achievement" placeholder="e.g. Won the 2024 internal hackathon" max={20} />;
}


export function PositionListEditor({ items, onChange, errors = {}, prefix, title }: SectionProps<Position>) {
  return (
    <RepeatableList
      title={title}
      items={items}
      onChange={onChange}
      makeEmpty={emptyPosition}
      addLabel="Add position"
      emptyText="Clubs, societies, volunteering or student leadership roles."
      summary={(p) => [p.title, p.organisation].filter(Boolean).join(", ")}
      renderItem={(p, update, i) => {
        const err = (f: string) => errors[`${prefix}.${i}.${f}`];
        return (
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Position" placeholder="e.g. Treasurer" value={p.title} maxLength={120} onChange={(ev) => update({ title: ev.target.value })} error={err("title")} />
            <Input
              label="Organisation"
              placeholder="e.g. Robotics Club"
              value={p.organisation}
              maxLength={160}
              onChange={(ev) => update({ organisation: ev.target.value })}
              error={err("organisation")}
            />
            <MonthField label="Start" value={p.startDate} onChange={(v) => update({ startDate: v })} error={err("startDate")} />
            <MonthField label="End (leave empty if ongoing)" value={p.endDate ?? ""} onChange={(v) => update({ endDate: v || null })} error={err("endDate")} />
            <TextareaField
              label="What you did"
              className="sm:col-span-2"
              value={p.description}
              maxLength={2000}
              onChange={(ev) => update({ description: ev.target.value })}
            />
          </div>
        );
      }}
    />
  );
}

export function AwardListEditor({ items, onChange, errors = {}, prefix, title }: SectionProps<Award>) {
  return (
    <RepeatableList
      title={title}
      items={items}
      onChange={onChange}
      makeEmpty={emptyAward}
      addLabel="Add award"
      emptyText="Named awards, honours or scholarships."
      summary={(a) => a.title}
      renderItem={(a, update, i) => {
        const err = (f: string) => errors[`${prefix}.${i}.${f}`];
        return (
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Award" value={a.title} maxLength={160} onChange={(ev) => update({ title: ev.target.value })} error={err("title")} />
            <Input label="Given by" value={a.issuer} maxLength={120} onChange={(ev) => update({ issuer: ev.target.value })} error={err("issuer")} />
            <NumberField label="Year" value={a.year} min={1950} max={new Date().getFullYear() + 8} onChange={(year) => update({ year })} error={err("year")} />
            <TextareaField
              label="Description (optional)"
              className="sm:col-span-2"
              rows={2}
              value={a.description}
              maxLength={2000}
              onChange={(ev) => update({ description: ev.target.value })}
            />
          </div>
        );
      }}
    />
  );
}

export function LanguageListEditor({ items, onChange, errors = {}, prefix, title }: SectionProps<Language>) {
  return (
    <RepeatableList
      title={title}
      items={items}
      onChange={onChange}
      makeEmpty={emptyLanguage}
      addLabel="Add language"
      emptyText="Languages you can work in."
      summary={(l) => l.name}
      renderItem={(l, update, i) => (
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Language" placeholder="e.g. English" value={l.name} maxLength={60} onChange={(ev) => update({ name: ev.target.value })} error={errors[`${prefix}.${i}.name`]} />
          <SelectField
            label="Proficiency"
            value={l.proficiency ?? ""}
            placeholder="Not specified"
            options={LANGUAGE_PROFICIENCY_OPTIONS}
            onChange={(ev) => update({ proficiency: (ev.target.value || null) as LanguageProficiency | null })}
            error={errors[`${prefix}.${i}.proficiency`]}
          />
        </div>
      )}
    />
  );
}
