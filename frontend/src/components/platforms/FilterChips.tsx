import { Check } from "lucide-react";
import { cn } from "../../lib/cn";

/** A labelled group of toggle chips (aria-pressed buttons). Empty selection = no filter. */
export function FilterChips<T extends string>({
  label,
  options,
  selected,
  onChange,
}: {
  label: string;
  options: { id: T; label: string }[];
  selected: T[];
  onChange: (next: T[]) => void;
}) {
  const toggle = (id: T) => onChange(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id]);
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-2">
      <span className="mr-1 text-xs font-medium uppercase tracking-wide text-fg-subtle">{label}</span>
      {options.map((o) => {
        const on = selected.includes(o.id);
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={on}
            onClick={() => toggle(o.id)}
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-sm transition-colors focus:outline-none focus-visible:ring-4 focus-visible:ring-brand/20",
              on ? "border-accent bg-accent-soft font-medium text-accent-text" : "border-border bg-surface text-fg-muted hover:border-border-strong hover:text-fg",
            )}
          >
            {on && <Check className="h-3.5 w-3.5" aria-hidden />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
