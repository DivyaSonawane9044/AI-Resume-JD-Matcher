import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { cn } from "../../../lib/cn";

const INDENT = "  ";

type Props = {
  value: string;
  onChange: (value: string) => void;
  /** Ctrl/Cmd+Enter. */
  onRun?: () => void;
  label: string;
  /** 1-based line to mark in the gutter (e.g. where an error was thrown). */
  errorLine?: number | null;
  maxLength?: number;
  className?: string;
  /** Height of the scroll area, e.g. "h-80". The editor scrolls inside itself, never the page. */
  heightClass?: string;
};

/**
 * A small code editor built on a <textarea>: monospace, line-number gutter, Tab inserts two spaces
 * (Shift+Tab outdents), Enter keeps the indentation, Ctrl/Cmd+Enter runs.
 *
 * Keyboard users are never trapped: press Esc, then Tab moves focus out as usual.
 */
export function CodeEditor({ value, onChange, onRun, label, errorLine, maxLength, className, heightClass = "h-80" }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const gutter = useRef<HTMLDivElement>(null);
  const hintId = useId();
  const [tabEscapes, setTabEscapes] = useState(false);
  const lineCount = useMemo(() => value.split("\n").length, [value]);

  /** Replaces [start, end) with text, keeping the browser's undo history where supported. */
  function replace(start: number, end: number, text: string, select?: [number, number]) {
    const el = ref.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(start, end);
    const viaCommand = typeof document.execCommand === "function" && document.execCommand("insertText", false, text);
    if (!viaCommand) {
      el.setRangeText(text, start, end, "end");
      onChange(el.value);
    }
    if (select) el.setSelectionRange(select[0], select[1]);
  }

  function indentLines(outdent: boolean) {
    const el = ref.current!;
    const { selectionStart: s, selectionEnd: e, value: v } = el;
    const lineStart = v.lastIndexOf("\n", s - 1) + 1;
    const block = v.slice(lineStart, e);
    const lines = block.split("\n");
    let firstShift = 0;
    const changed = lines.map((line, i) => {
      if (!outdent) {
        if (i === 0) firstShift = INDENT.length;
        return INDENT + line;
      }
      const remove = line.startsWith(INDENT) ? INDENT.length : line.startsWith(" ") ? 1 : 0;
      if (i === 0) firstShift = -remove;
      return line.slice(remove);
    });
    const text = changed.join("\n");
    if (text === block) return;
    replace(lineStart, e, text, [Math.max(lineStart, s + firstShift), lineStart + text.length]);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    const el = e.currentTarget;
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      onRun?.();
      return;
    }
    if (e.key === "Escape") {
      setTabEscapes(true);
      return;
    }
    if (e.key === "Tab") {
      if (tabEscapes || e.altKey || e.metaKey || e.ctrlKey) {
        setTabEscapes(false);
        return; // let focus move
      }
      e.preventDefault();
      const multiLine = el.value.slice(el.selectionStart, el.selectionEnd).includes("\n");
      if (e.shiftKey || multiLine) indentLines(e.shiftKey);
      else replace(el.selectionStart, el.selectionEnd, INDENT);
      return;
    }
    if (tabEscapes) setTabEscapes(false);
    if (e.key === "Enter" && !e.shiftKey && !e.altKey && el.selectionStart === el.selectionEnd) {
      const v = el.value;
      const pos = el.selectionStart;
      const lineStart = v.lastIndexOf("\n", pos - 1) + 1;
      const before = v.slice(lineStart, pos);
      const indent = before.match(/^[ \t]*/)?.[0] ?? "";
      const opens = /[{[(]\s*$/.test(before);
      if (!indent && !opens) return;
      e.preventDefault();
      replace(pos, pos, `\n${indent}${opens ? INDENT : ""}`);
    }
  }

  return (
    <div className={cn("min-w-0", className)}>
      <div
        className={cn(
          "flex overflow-hidden rounded-lg border border-border bg-surface-2 shadow-sm transition-[border-color,box-shadow] duration-150",
          "focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/20",
          heightClass,
        )}
      >
        <div
          ref={gutter}
          aria-hidden
          className="shrink-0 select-none overflow-hidden border-r border-border bg-surface py-3 pl-2 pr-2 text-right font-mono text-xs leading-6 text-fg-subtle tabular-nums sm:text-sm"
        >
          {Array.from({ length: lineCount }, (_, i) => (
            <div key={i} className={cn("min-w-[2ch] px-1", errorLine === i + 1 && "rounded bg-danger-soft font-semibold text-danger")}>
              {i + 1}
            </div>
          ))}
          {/* Room for the textarea's horizontal scrollbar, so the last numbers can scroll into view. */}
          <div className="h-8" />
        </div>
        <textarea
          ref={ref}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => setTabEscapes(false)}
          onScroll={(e) => {
            if (gutter.current) gutter.current.scrollTop = e.currentTarget.scrollTop;
          }}
          aria-label={label}
          aria-describedby={hintId}
          aria-multiline="true"
          maxLength={maxLength}
          wrap="off"
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          data-gramm="false"
          className="min-w-0 flex-1 resize-none overflow-auto whitespace-pre bg-transparent px-3 py-3 font-mono text-xs leading-6 text-fg outline-none [tab-size:2] sm:text-sm"
        />
      </div>
      <p id={hintId} className="mt-1.5 text-xs text-fg-muted">
        Tab indents · Esc then Tab leaves the editor{onRun ? " · Ctrl/⌘ + Enter runs" : ""}
      </p>
      <div className="flex justify-between gap-2 text-xs text-fg-muted">
        <span aria-live="polite">{tabEscapes ? "Tab now moves focus out of the editor." : ""}</span>
        {maxLength && value.length > maxLength * 0.8 ? (
          <span className={cn("tabular-nums", value.length >= maxLength && "text-danger")}>
            {value.length.toLocaleString("en-US")}/{maxLength.toLocaleString("en-US")}
          </span>
        ) : null}
      </div>
    </div>
  );
}
