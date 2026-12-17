import { cn } from "../../lib/cn";
import { TAG_LABELS } from "../../lib/career/community";
import type { CommunityTag } from "../../types/career/community";

/** Row of toggle chips (aria-pressed), wrapping on small screens. */
export function TagChips({
  tags,
  selected,
  onToggle,
  label,
  allOption,
  disabledTags = [],
}: {
  tags: readonly CommunityTag[];
  selected: readonly CommunityTag[];
  onToggle: (tag: CommunityTag | null) => void;
  label: string;
  /** Adds a leading "All" chip that is pressed when nothing is selected. */
  allOption?: boolean;
  disabledTags?: readonly CommunityTag[];
}) {
  const chip = (pressed: boolean) =>
    cn(
      "inline-flex h-8 items-center rounded-full border px-3 text-sm font-medium transition-colors",
      "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/20 disabled:opacity-50",
      pressed ? "border-transparent bg-accent text-accent-fg" : "border-border bg-surface text-fg-muted hover:border-border-strong hover:text-fg",
    );
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {allOption && (
        <button type="button" aria-pressed={selected.length === 0} onClick={() => onToggle(null)} className={chip(selected.length === 0)}>
          All
        </button>
      )}
      {tags.map((t) => {
        const pressed = selected.includes(t);
        return (
          <button key={t} type="button" aria-pressed={pressed} disabled={!pressed && disabledTags.includes(t)} onClick={() => onToggle(t)} className={chip(pressed)}>
            {TAG_LABELS[t]}
          </button>
        );
      })}
    </div>
  );
}
