import { AnimatePresence, motion } from "framer-motion";
import { ArrowBigUp } from "lucide-react";
import { cn } from "../../lib/cn";

/** Toggle button for upvotes. aria-pressed carries the state; the count animates (off for reduced motion). */
export function UpvoteButton({
  count,
  pressed,
  onToggle,
  label,
  size = "md",
  disabled = false,
}: {
  count: number;
  pressed: boolean;
  onToggle: () => void;
  /** What is being upvoted, for screen readers, e.g. the post title. */
  label: string;
  size?: "sm" | "md";
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={`Upvote ${label}${count ? ` (${count} ${count === 1 ? "vote" : "votes"})` : ""}`}
      onClick={onToggle}
      disabled={disabled}
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-lg border font-medium tabular-nums transition-colors",
        "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/20 disabled:opacity-55",
        size === "sm" ? "h-8 px-2 text-xs" : "h-9 px-2.5 text-sm",
        pressed ? "border-transparent bg-accent-soft text-accent-text" : "border-border bg-surface text-fg-muted hover:border-border-strong hover:text-fg",
      )}
    >
      <ArrowBigUp className={cn(size === "sm" ? "h-4 w-4" : "h-5 w-5", pressed && "fill-current")} aria-hidden />
      <span className="relative inline-flex min-w-[1ch] justify-center overflow-hidden" aria-hidden>
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span key={count} initial={{ y: pressed ? 8 : -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: pressed ? -8 : 8, opacity: 0 }} transition={{ duration: 0.15 }}>
            {count}
          </motion.span>
        </AnimatePresence>
      </span>
    </button>
  );
}
