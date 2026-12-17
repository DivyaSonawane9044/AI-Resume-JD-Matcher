import { cn } from "../../lib/cn";
import { fieldClasses } from "../ui/Input";

/** Labelled textarea with error/help text and a character counter, wired to aria-describedby. */
export function TextArea({
  id,
  label,
  value,
  onChange,
  rows,
  max,
  error,
  help,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  rows: number;
  max: number;
  error?: string;
  help?: string;
  placeholder?: string;
}) {
  const over = value.length > max;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-fg">
        {label}
      </label>
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={rows}
        maxLength={max}
        placeholder={placeholder}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-help`}
        className={cn(fieldClasses, "resize-y", error ? "border-danger" : "border-border")}
      />
      <div id={`${id}-help`} className="mt-1.5 flex justify-between gap-4 text-sm">
        <span className={error ? "text-danger" : "text-fg-muted"}>{error ?? help}</span>
        <span className={cn("shrink-0 tabular-nums", over ? "text-danger" : "text-fg-muted")}>
          {value.length.toLocaleString()} / {max.toLocaleString()}
        </span>
      </div>
    </div>
  );
}
