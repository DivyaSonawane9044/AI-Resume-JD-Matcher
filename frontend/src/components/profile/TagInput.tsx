import { useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Plus, X } from "lucide-react";
import { cn } from "../../lib/cn";
import { durations, ease } from "../../lib/motion";
import { useSkillSuggestions } from "../../hooks/useProfile";

export type TagInputProps = {
  label: string;
  value: string[];
  onChange: (tags: string[]) => void;
  /** Options to pick from (filtered by what's typed). Free text is always allowed. */
  suggestions?: string[];
  /** Called with the typed text, e.g. to fetch suggestions from the server. */
  onQueryChange?: (q: string) => void;
  placeholder?: string;
  hint?: ReactNode;
  error?: string;
  max?: number;
  maxLength?: number;
  className?: string;
};

/**
 * Searchable multi-select (WAI-ARIA combobox + listbox).
 * Keyboard: ↓/↑ move through suggestions, Enter or "," adds the highlighted suggestion (or the typed
 * text), Backspace in an empty box removes the last tag, Escape closes the list.
 */
export function TagInput({
  label,
  value,
  onChange,
  suggestions = [],
  onQueryChange,
  placeholder = "Type and press Enter",
  hint,
  error,
  max = 20,
  maxLength = 60,
  className,
}: TagInputProps) {
  const id = useId();
  const listId = `${id}-list`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const full = value.length >= max;

  const options = useMemo(() => {
    const have = new Set(value.map((v) => v.toLowerCase()));
    const q = query.trim().toLowerCase();
    // Server-provided suggestions are already matched (including aliases like "k8s"), so don't filter them again.
    const matches = (s: string) => !q || !!onQueryChange || s.toLowerCase().includes(q);
    return suggestions.filter((s) => !have.has(s.toLowerCase()) && matches(s)).slice(0, 8);
  }, [suggestions, value, query, onQueryChange]);
  const showList = open && options.length > 0 && !full;

  function setQ(q: string) {
    setQuery(q);
    setActive(-1);
    setOpen(true);
    onQueryChange?.(q);
  }

  function add(raw: string) {
    const tag = raw.trim().replace(/\s+/g, " ").slice(0, maxLength);
    if (!tag || full) return;
    if (!value.some((v) => v.toLowerCase() === tag.toLowerCase())) onChange([...value, tag]);
    setQ("");
  }

  function remove(i: number) {
    onChange(value.filter((_, j) => j !== i));
    inputRef.current?.focus();
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setOpen(true);
        if (options.length) setActive((a) => (a + 1) % options.length);
        break;
      case "ArrowUp":
        e.preventDefault();
        if (options.length) setActive((a) => (a <= 0 ? options.length - 1 : a - 1));
        break;
      case "Enter":
      case ",":
        if (e.key === "Enter" && !query.trim() && active < 0) return; // let Enter submit forms when there's nothing to add
        e.preventDefault();
        add(showList && active >= 0 ? options[active]! : query);
        break;
      case "Backspace":
        if (!query && value.length) remove(value.length - 1);
        break;
      case "Escape":
        if (showList) {
          e.preventDefault();
          setOpen(false);
          setActive(-1);
        }
        break;
    }
  }

  const describedBy = [error ? `${id}-error` : hint ? `${id}-hint` : null, `${id}-count`].filter(Boolean).join(" ");

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-fg">
        {label}
      </label>
      <div className="relative">
        <div
          onClick={() => inputRef.current?.focus()}
          className={cn(
            "flex min-h-11 w-full cursor-text flex-wrap items-center gap-1.5 rounded-lg border bg-surface px-2 py-1.5 shadow-sm",
            "transition-[border-color,box-shadow] duration-150 focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/20",
            error ? "border-danger" : "border-border",
          )}
        >
          <ul className="contents" aria-label={`Selected: ${label}`}>
            <AnimatePresence initial={false}>
              {value.map((tag, i) => (
                <motion.li
                  key={tag}
                  layout
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.85 }}
                  transition={{ duration: durations.fast, ease }}
                  className="inline-flex items-center gap-1 rounded-full bg-accent-soft py-0.5 pl-2.5 pr-1 text-sm text-accent-text"
                >
                  {tag}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      remove(i);
                    }}
                    aria-label={`Remove ${tag}`}
                    className="rounded-full p-0.5 hover:bg-surface"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden />
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          <input
            ref={inputRef}
            id={id}
            role="combobox"
            aria-expanded={showList}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            value={query}
            maxLength={maxLength}
            disabled={full}
            placeholder={full ? `Limit of ${max} reached` : value.length ? "" : placeholder}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKeyDown}
            onFocus={() => setOpen(true)}
            onBlur={() => {
              setOpen(false);
              setActive(-1);
            }}
            className="min-w-[8rem] flex-1 bg-transparent px-1.5 py-1 text-sm text-fg placeholder:text-fg-subtle focus:outline-none"
          />
        </div>

        <ul
          id={listId}
          role="listbox"
          aria-label={`${label} suggestions`}
          hidden={!showList}
          className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-border bg-surface p-1 shadow-pop"
        >
          {options.map((o, i) => (
            <li
              key={o}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              // mousedown, not click: keeps focus in the input so blur doesn't close the list first
              onMouseDown={(e) => {
                e.preventDefault();
                add(o);
              }}
              onMouseEnter={() => setActive(i)}
              className={cn(
                "flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-sm",
                i === active ? "bg-accent-soft text-accent-text" : "text-fg hover:bg-surface-2",
              )}
            >
              <Plus className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden />
              {o}
            </li>
          ))}
        </ul>
      </div>
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-fg-muted">
          {hint}
        </p>
      ) : null}
      <p id={`${id}-count`} className="sr-only" aria-live="polite">
        {value.length} of {max} selected
      </p>
    </div>
  );
}

/** TagInput with suggestions from GET /api/profile/skill-suggestions. */
export function SkillTagInput(props: Omit<TagInputProps, "suggestions" | "onQueryChange">) {
  const [q, setQ] = useState("");
  const { data } = useSkillSuggestions(q);
  return <TagInput {...props} suggestions={data ?? []} onQueryChange={setQ} />;
}
