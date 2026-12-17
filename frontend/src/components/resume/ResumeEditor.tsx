import { useId, useState, type ReactNode } from "react";
import { ChevronDown, Eye, EyeOff, Plus, Sparkles, Trash2 } from "lucide-react";
import { Button } from "../ui/Button";
import { Input, fieldClasses } from "../ui/Input";
import { Checkbox, MonthField, TextareaField } from "../profile/fields";
import { TagInput } from "../profile/TagInput";
import { DragHandle, MoveButtons, SortableList } from "./Sortable";
import { cn } from "../../lib/cn";
import { move, moveSection, reorderSections, updateSection } from "../../lib/resume/edit";
import { ADDABLE_TYPES, SECTION_META, emptyEntry, emptySkillGroup, entryLabel, newSection, type EntryField } from "../../lib/resume/sections";
import type { EntryItem, EntrySection, HeaderItem, ResumeDraft, ResumeSection, SectionType, SkillsSection, SuggestRequest, TextSection } from "../../types/resume";

export type Update = (fn: (d: ResumeDraft) => ResumeDraft) => void;

/**
 * Content editor: every field of every section; add, remove, hide, rename and reorder sections
 * (drag and drop or Move up/down), and reorder items inside a section.
 */
export function ResumeEditor({ draft, update, onSuggest }: { draft: ResumeDraft; update: Update; onSuggest: (req: SuggestRequest) => void }) {
  const header = draft.sections.find((s) => s.type === "header");
  const rest = draft.sections.filter((s) => s.type !== "header");
  const offset = header ? 1 : 0;
  const [openIds, setOpenIds] = useState<Set<string>>(() => new Set(draft.sections.slice(0, 4).map((s) => s.id)));
  const toggle = (id: string, open?: boolean) =>
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (open ?? !next.has(id)) next.add(id);
      else next.delete(id);
      return next;
    });

  return (
    <div className="space-y-3">
      {header?.type === "header" && (
        <SectionShell section={header} open={openIds.has(header.id)} onToggle={() => toggle(header.id)} update={update} fixed>
          <HeaderEditor item={header.items[0]} onChange={(item) => update((d) => updateSection(d, header.id, (s) => ({ ...s, items: [item] }) as ResumeSection))} />
        </SectionShell>
      )}

      <SortableList items={rest} label={(s) => s.title || SECTION_META[s.type].label} onReorder={(a, o) => update((d) => reorderSections(d, a, o))}>
        {(section, i, handle, dragging) => (
          <SectionShell
            section={section}
            open={openIds.has(section.id)}
            onToggle={() => toggle(section.id)}
            update={update}
            dragging={dragging}
            controls={
              <>
                <DragHandle handle={handle} label={`Drag to reorder ${section.title || SECTION_META[section.type].label}`} />
                <MoveButtons name={section.title || SECTION_META[section.type].label} index={i + offset} offset={offset} count={rest.length + offset} onMove={(delta) => update((d) => moveSection(d, section.id, delta))} />
              </>
            }
          >
            <SectionBody section={section} update={update} onSuggest={onSuggest} />
          </SectionShell>
        )}
      </SortableList>

      <AddSection
        existing={draft.sections.map((s) => s.type)}
        onAdd={(type) => {
          const s = newSection(type);
          update((d) => ({ ...d, sections: [...d.sections, s] }));
          toggle(s.id, true);
        }}
      />
    </div>
  );
}

/* ─── Section shell: title, hide, remove, collapse ───────────────────────── */

function SectionShell({
  section,
  open,
  onToggle,
  update,
  controls,
  fixed = false,
  dragging = false,
  children,
}: {
  section: ResumeSection;
  open: boolean;
  onToggle: () => void;
  update: Update;
  controls?: ReactNode;
  fixed?: boolean;
  dragging?: boolean;
  children: ReactNode;
}) {
  const bodyId = useId();
  const [confirming, setConfirming] = useState(false);
  const name = section.title || SECTION_META[section.type].label;
  return (
    <div className={cn("rounded-card border border-border bg-surface shadow-card", dragging && "shadow-pop ring-2 ring-brand/40", !section.visible && "opacity-75")}>
      <div className="flex items-center gap-1 px-2 py-2 sm:px-3">
        {controls}
        <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={bodyId} className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1.5 py-1 text-left hover:bg-surface-2">
          <ChevronDown className={cn("h-4 w-4 shrink-0 text-fg-muted transition-transform motion-reduce:transition-none", !open && "-rotate-90")} aria-hidden />
          <span className="truncate font-medium text-fg">{fixed ? "Contact details" : name}</span>
          {!section.visible && <span className="shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-xs text-fg-muted">Hidden</span>}
        </button>
        <button
          type="button"
          aria-pressed={!section.visible}
          aria-label={section.visible ? `Hide ${name}` : `Show ${name}`}
          title={section.visible ? "Hide from the resume" : "Show on the resume"}
          onClick={() => update((d) => updateSection(d, section.id, (s) => ({ ...s, visible: !s.visible })))}
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-fg-muted hover:bg-surface-2 hover:text-fg"
        >
          {section.visible ? <Eye className="h-4 w-4" aria-hidden /> : <EyeOff className="h-4 w-4" aria-hidden />}
        </button>
        {!fixed && (
          <button
            type="button"
            aria-label={`Remove ${name}`}
            onClick={() => setConfirming(true)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-fg-muted hover:bg-danger-soft hover:text-danger"
          >
            <Trash2 className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>
      {confirming && (
        <div role="alertdialog" aria-label={`Remove ${name}?`} className="mx-3 mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
          <span>Remove “{name}” and everything in it?</span>
          <span className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => setConfirming(false)}>
              Keep
            </Button>
            <Button size="sm" variant="danger" onClick={() => update((d) => ({ ...d, sections: d.sections.filter((s) => s.id !== section.id) }))}>
              Remove
            </Button>
          </span>
        </div>
      )}
      <div id={bodyId} hidden={!open} className="border-t border-border px-4 py-4 sm:px-5">
        {!fixed && section.type !== "headline" && (
          <Input
            label="Section title"
            value={section.title}
            maxLength={60}
            onChange={(e) => {
              const title = e.target.value;
              update((d) => updateSection(d, section.id, (s) => ({ ...s, title })));
            }}
            className="mb-4"
          />
        )}
        {children}
      </div>
    </div>
  );
}

/* ─── Section bodies ───────────────────────────────────────────────────────── */

function SectionBody({ section, update, onSuggest }: { section: ResumeSection; update: Update; onSuggest: (req: SuggestRequest) => void }) {
  switch (section.type) {
    case "header":
      return null;
    case "headline":
    case "summary":
      return <TextEditor section={section} update={update} onSuggest={onSuggest} />;
    case "skills":
      return <SkillsEditor section={section} update={update} onSuggest={onSuggest} />;
    default:
      return <EntriesEditor section={section} update={update} onSuggest={onSuggest} />;
  }
}

function HeaderEditor({ item, onChange }: { item: HeaderItem | undefined; onChange: (h: HeaderItem) => void }) {
  if (!item) return null;
  const field = (key: keyof HeaderItem, label: string, props: Record<string, unknown> = {}) => (
    <Input label={label} value={item[key]} onChange={(e) => onChange({ ...item, [key]: e.target.value })} {...props} />
  );
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {field("fullName", "Full name", { maxLength: 80, autoComplete: "name", className: "sm:col-span-2" })}
      {field("email", "Email", { type: "email", maxLength: 160, autoComplete: "email" })}
      {field("phone", "Phone", { type: "tel", maxLength: 30, autoComplete: "tel" })}
      {field("location", "Location", { maxLength: 120, placeholder: "City, Country" })}
      {field("linkedinUrl", "LinkedIn", { maxLength: 300, placeholder: "linkedin.com/in/you" })}
      {field("githubUrl", "GitHub", { maxLength: 300, placeholder: "github.com/you" })}
      {field("websiteUrl", "Website or portfolio", { maxLength: 300, placeholder: "https://" })}
    </div>
  );
}

function SuggestButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <Button size="sm" variant="secondary" onClick={onClick} leftIcon={<Sparkles className="h-4 w-4 text-brand" aria-hidden />} aria-label={label}>
      AI suggest
    </Button>
  );
}

function TextEditor({ section, update, onSuggest }: { section: TextSection; update: Update; onSuggest: (req: SuggestRequest) => void }) {
  const item = section.items[0] ?? { id: "text", text: "" };
  const set = (text: string) => update((d) => updateSection(d, section.id, (s) => ({ ...s, items: [{ ...item, text }, ...(s as TextSection).items.slice(1)] }) as ResumeSection));
  if (section.type === "headline")
    return <Input label="Headline" value={item.text} maxLength={150} placeholder="e.g. Full Stack Developer · React · Node.js" onChange={(e) => set(e.target.value)} />;
  return (
    <div className="space-y-3">
      <TextareaField
        label="Professional summary"
        rows={5}
        value={item.text}
        maxLength={1500}
        placeholder="2–3 sentences: who you are, what you're great at, what you're looking for."
        hint={`${item.text.length}/1500`}
        onChange={(e) => set(e.target.value)}
      />
      <SuggestButton label="AI suggest a summary" onClick={() => onSuggest({ section: "summary", sectionId: section.id })} />
    </div>
  );
}

function SkillsEditor({ section, update, onSuggest }: { section: SkillsSection; update: Update; onSuggest: (req: SuggestRequest) => void }) {
  const set = (items: SkillsSection["items"]) => update((d) => updateSection(d, section.id, (s) => ({ ...s, items }) as ResumeSection));
  return (
    <div className="space-y-5">
      {section.items.map((g, i) => (
        <div key={g.id} className="rounded-lg border border-border p-3">
          <div className="flex items-end gap-2">
            <Input label="Group name" value={g.label} maxLength={40} placeholder="e.g. Technical" className="flex-1" onChange={(e) => set(section.items.map((x) => (x.id === g.id ? { ...x, label: e.target.value } : x)))} />
            <MoveButtons name={g.label || `group ${i + 1}`} index={i} count={section.items.length} onMove={(delta) => set(move(section.items, i, i + delta))} />
            <Button size="icon" variant="ghost" aria-label={`Remove ${g.label || "group"}`} onClick={() => set(section.items.filter((x) => x.id !== g.id))}>
              <Trash2 className="h-4 w-4" aria-hidden />
            </Button>
          </div>
          <TagInput label={`Skills in ${g.label || "this group"}`} value={g.skills} max={40} onChange={(skills) => set(section.items.map((x) => (x.id === g.id ? { ...x, skills } : x)))} className="mt-3" />
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        {section.items.length < 10 && (
          <Button size="sm" variant="secondary" leftIcon={<Plus className="h-4 w-4" aria-hidden />} onClick={() => set([...section.items, emptySkillGroup()])}>
            Add skill group
          </Button>
        )}
        <SuggestButton label="AI suggest skills" onClick={() => onSuggest({ section: "skills", sectionId: section.id })} />
      </div>
    </div>
  );
}

function EntriesEditor({ section, update, onSuggest }: { section: EntrySection; update: Update; onSuggest: (req: SuggestRequest) => void }) {
  const meta = SECTION_META[section.type];
  const [open, setOpen] = useState<Set<string>>(() => new Set(section.items.length === 1 ? [section.items[0]!.id] : []));
  const setItems = (fn: (items: EntryItem[]) => EntryItem[]) => update((d) => updateSection(d, section.id, (s) => ({ ...s, items: fn((s as EntrySection).items) }) as ResumeSection));

  return (
    <div className="space-y-2">
      {section.items.length === 0 && <p className="text-sm text-fg-muted">Nothing here yet.</p>}
      <SortableList
        items={section.items}
        label={(e) => entryLabel(e, "entry")}
        onReorder={(a, o) => setItems((items) => move(items, items.findIndex((x) => x.id === a), items.findIndex((x) => x.id === o)))}
      >
        {(item, i, handle, dragging) => {
          const name = entryLabel(item, `${meta.label} ${i + 1}`);
          const isOpen = open.has(item.id);
          return (
            <div className={cn("rounded-lg border border-border bg-surface", dragging && "shadow-pop")}>
              <div className="flex items-center gap-1 px-1.5 py-1.5">
                <DragHandle handle={handle} label={`Drag to reorder ${name}`} />
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() =>
                    setOpen((prev) => {
                      const next = new Set(prev);
                      if (next.has(item.id)) next.delete(item.id);
                      else next.add(item.id);
                      return next;
                    })
                  }
                  className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1.5 py-1 text-left text-sm hover:bg-surface-2"
                >
                  <ChevronDown className={cn("h-4 w-4 shrink-0 text-fg-muted transition-transform motion-reduce:transition-none", !isOpen && "-rotate-90")} aria-hidden />
                  <span className="truncate text-fg">{name}</span>
                </button>
                <MoveButtons name={name} index={i} count={section.items.length} onMove={(delta) => setItems((items) => move(items, i, i + delta))} />
                <button
                  type="button"
                  aria-label={`Remove ${name}`}
                  onClick={() => setItems((items) => items.filter((x) => x.id !== item.id))}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-fg-muted hover:bg-danger-soft hover:text-danger"
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </button>
              </div>
              {isOpen && (
                <div className="border-t border-border p-3 sm:p-4">
                  <EntryFields fields={meta.fields ?? {}} item={item} onChange={(next) => setItems((items) => items.map((x) => (x.id === item.id ? next : x)))} />
                  {meta.suggest && meta.suggest !== "summary" && meta.suggest !== "skills" && (
                    <div className="mt-4">
                      <SuggestButton label={`AI suggest for ${name}`} onClick={() => onSuggest({ section: meta.suggest!, sectionId: section.id, itemIndex: i })} />
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        }}
      </SortableList>
      {section.items.length < 30 && (
        <Button
          size="sm"
          variant="secondary"
          leftIcon={<Plus className="h-4 w-4" aria-hidden />}
          onClick={() => {
            const e = emptyEntry();
            setItems((items) => [...items, e]);
            setOpen((prev) => new Set(prev).add(e.id));
          }}
        >
          {meta.addLabel ?? "Add entry"}
        </Button>
      )}
    </div>
  );
}

function EntryFields({ fields, item, onChange }: { fields: Partial<Record<EntryField, string>>; item: EntryItem; onChange: (e: EntryItem) => void }) {
  const set = <K extends keyof EntryItem>(k: K, v: EntryItem[K]) => onChange({ ...item, [k]: v });
  const bulletCount = item.bullets.filter((b) => b.trim()).length;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.title && <Input label={fields.title} value={item.title} maxLength={120} onChange={(e) => set("title", e.target.value)} />}
      {fields.subtitle && <Input label={fields.subtitle} value={item.subtitle} maxLength={120} onChange={(e) => set("subtitle", e.target.value)} />}
      {fields.location && <Input label={fields.location} value={item.location} maxLength={120} onChange={(e) => set("location", e.target.value)} />}
      {fields.url && <Input label={fields.url} value={item.url} maxLength={300} placeholder="https://" onChange={(e) => set("url", e.target.value)} />}
      {fields.range && (
        <>
          <MonthField label="Start" value={item.startDate} onChange={(v) => set("startDate", v)} />
          <div>
            <MonthField label="End" value={item.current ? "" : item.endDate} disabled={item.current} onChange={(v) => set("endDate", v)} />
            <Checkbox className="mt-2" label="I currently do this" checked={item.current} onChange={(v) => onChange({ ...item, current: v, endDate: v ? "" : item.endDate })} />
          </div>
        </>
      )}
      {fields.date && <MonthField label={fields.date} value={item.endDate} onChange={(v) => set("endDate", v)} />}
      {fields.tags && <TagInput label={fields.tags} value={item.tags} max={20} onChange={(tags) => set("tags", tags)} className="sm:col-span-2" />}
      {fields.description && (
        <TextareaField label={fields.description} rows={2} maxLength={1500} value={item.description} onChange={(e) => set("description", e.target.value)} className="sm:col-span-2" />
      )}
      {fields.bullets && (
        <TextareaField
          label={fields.bullets}
          rows={Math.min(8, Math.max(3, item.bullets.length + 1))}
          value={item.bullets.join("\n")}
          hint={`${bulletCount}/12 bullet points. Start each with an action verb (Built, Led, Reduced…).`}
          onChange={(e) => set("bullets", e.target.value.split("\n").slice(0, 12))}
          className="sm:col-span-2"
        />
      )}
    </div>
  );
}

/* ─── Add section ───────────────────────────────────────────────────────── */

function AddSection({ existing, onAdd }: { existing: SectionType[]; onAdd: (t: SectionType) => void }) {
  const id = useId();
  const available = ADDABLE_TYPES.filter((t) => SECTION_META[t].repeatable || !existing.includes(t));
  const [type, setType] = useState<SectionType | "">("");
  if (!available.length) return null;
  return (
    <div className="flex items-end gap-2 rounded-card border border-dashed border-border-strong p-3">
      <div className="flex-1">
        <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-fg">
          Add a section
        </label>
        <select id={id} value={type} onChange={(e) => setType(e.target.value as SectionType)} className={cn(fieldClasses, "appearance-auto border-border")}>
          <option value="">Choose a section…</option>
          {available.map((t) => (
            <option key={t} value={t}>
              {SECTION_META[t].label}
            </option>
          ))}
        </select>
      </div>
      <Button
        variant="secondary"
        disabled={!type}
        leftIcon={<Plus className="h-4 w-4" aria-hidden />}
        onClick={() => {
          if (!type) return;
          onAdd(type);
          setType("");
        }}
      >
        Add
      </Button>
    </div>
  );
}
