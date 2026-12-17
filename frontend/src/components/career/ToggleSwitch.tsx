import { useId, type ReactNode } from "react";
import { cn } from "../../lib/cn";

/**
 * Accessible on/off switch (button role="switch") with a visible label and optional description.
 * The whole row is the label; Space/Enter toggle it like any button.
 */
export function ToggleSwitch({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  busy = false,
  className,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
  busy?: boolean;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cn("flex items-start justify-between gap-4", className)}>
      <div className="min-w-0">
        <label htmlFor={id} className={cn("block text-sm font-medium text-fg", disabled ? "cursor-not-allowed" : "cursor-pointer")}>
          {label}
        </label>
        {description && (
          <p id={`${id}-desc`} className="mt-0.5 text-sm text-fg-muted">
            {description}
          </p>
        )}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={description ? `${id}-desc` : undefined}
        aria-busy={busy || undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-150",
          "disabled:cursor-not-allowed disabled:opacity-55",
          checked ? "bg-accent" : "bg-fg-subtle",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "inline-block h-5 w-5 rounded-full bg-accent-fg shadow-sm transition-transform duration-150 ease-out",
            checked ? "translate-x-[22px]" : "translate-x-0.5",
          )}
        />
      </button>
    </div>
  );
}
