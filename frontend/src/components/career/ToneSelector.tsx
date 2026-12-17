import { useId } from "react";
import { cn } from "../../lib/cn";

export type SegmentOption<T extends string> = { value: T; label: string; description?: string };

/**
 * Segmented single choice built on native radio inputs inside a fieldset,
 * so arrow keys, labels and screen readers work without extra ARIA.
 */
export function ToneSelector<T extends string>({
  legend,
  options,
  value,
  onChange,
  className,
}: {
  legend: string;
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  const name = useId();
  return (
    <fieldset className={className}>
      <legend className="mb-1.5 block text-sm font-medium text-fg">{legend}</legend>
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map((o) => {
          const checked = o.value === value;
          return (
            <label
              key={o.value}
              className={cn(
                "relative flex min-h-10 min-w-0 cursor-pointer flex-col justify-center break-words rounded-lg border px-2 py-2 text-center text-sm transition-colors sm:px-3",
                "has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-brand/20",
                checked ? "border-accent bg-accent-soft font-medium text-accent-text" : "border-border bg-surface text-fg-muted hover:border-border-strong hover:text-fg",
              )}
            >
              <input type="radio" name={name} value={o.value} checked={checked} onChange={() => onChange(o.value)} className="sr-only" />
              <span>{o.label}</span>
              {o.description && <span className="mt-0.5 text-xs font-normal text-fg-muted">{o.description}</span>}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
