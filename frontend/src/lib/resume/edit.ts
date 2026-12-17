import type { EntryItem, EntrySection, ResumeDraft, ResumeSection, SuggestResponse, Suggestion } from "../../types/resume";
import { getTemplate } from "./templates";

/** Pure editing helpers: every function returns a new draft and never mutates its input. */

export function move<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const next = list.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item!);
  return next;
}

export function updateSection(draft: ResumeDraft, id: string, fn: (s: ResumeSection) => ResumeSection): ResumeDraft {
  return { ...draft, sections: draft.sections.map((s) => (s.id === id ? fn(s) : s)) };
}

/** Moves a section among the non-header sections (the header always stays first). */
export function moveSection(draft: ResumeDraft, id: string, delta: number): ResumeDraft {
  const i = draft.sections.findIndex((s) => s.id === id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= draft.sections.length || draft.sections[j]!.type === "header" || draft.sections[i]!.type === "header") return draft;
  return { ...draft, sections: move(draft.sections, i, j) };
}

export function reorderSections(draft: ResumeDraft, activeId: string, overId: string): ResumeDraft {
  const from = draft.sections.findIndex((s) => s.id === activeId);
  const to = draft.sections.findIndex((s) => s.id === overId);
  if (from < 0 || to < 0 || draft.sections[to]!.type === "header") return draft;
  return { ...draft, sections: move(draft.sections, from, to) };
}

/** Switching template keeps every section and item; only the template's accent and font are applied. */
export function switchTemplate(draft: ResumeDraft, templateId: string): ResumeDraft {
  const t = getTemplate(templateId);
  return { ...draft, templateId: t.id, theme: { ...draft.theme, accent: t.theme.accent, font: t.theme.font } };
}

/** Applies an accepted suggestion (possibly edited) to the draft. */
export function applySuggestion(draft: ResumeDraft, res: Pick<SuggestResponse, "target" | "sectionId" | "itemIndex">, s: Suggestion, text: string): ResumeDraft {
  const value = text.trim();
  if (!value) return draft;
  return updateSection(draft, res.sectionId, (section) => {
    if (section.type === "summary" || section.type === "headline") {
      const items = section.items.length ? section.items : [{ id: "summary", text: "" }];
      return { ...section, items: items.map((it, i) => (i === 0 ? { ...it, text: value } : it)) };
    }
    if (section.type === "skills") {
      if (section.items.some((g) => g.skills.some((x) => x.toLowerCase() === value.toLowerCase()))) return section;
      const soft = s.group === "soft";
      let idx = section.items.findIndex((g) => (soft ? /soft/i.test(g.label) : !/soft/i.test(g.label)));
      if (idx < 0) idx = 0;
      if (!section.items.length) return { ...section, items: [{ id: `g${Date.now()}`, label: soft ? "Soft skills" : "Technical", skills: [value] }] };
      return { ...section, items: section.items.map((g, i) => (i === idx ? { ...g, skills: [...g.skills, value].slice(0, 40) } : g)) };
    }
    if (section.type === "header") return section;
    const entries = section as EntrySection;
    const index = res.itemIndex ?? 0;
    return { ...entries, items: entries.items.map((e, i) => (i === index ? applyToEntry(e, s.original, value) : e)) };
  });
}

function applyToEntry(e: EntryItem, original: string, value: string): EntryItem {
  const at = original ? e.bullets.findIndex((b) => b.trim() === original.trim()) : -1;
  if (at >= 0) return { ...e, bullets: e.bullets.map((b, i) => (i === at ? value : b)) };
  if (original && e.description.trim() === original.trim()) return { ...e, description: value };
  if (original && e.title.trim() === original.trim()) return value.length <= 120 ? { ...e, title: value } : { ...e, title: "", description: value };
  return { ...e, bullets: [...e.bullets.filter((b) => b.trim()), value].slice(0, 12) };
}
