import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Copy } from "lucide-react";
import { Button } from "../ui/Button";
import { useToast } from "../../hooks/useToast";
import { cn } from "../../lib/cn";

/** Copy-to-clipboard button with the same check-mark animation as BulletRewriteCard. */
export function CopyButton({
  text,
  label = "Copy",
  srLabel,
  toastMessage = "Copied to clipboard",
  size = "sm",
  variant = "secondary",
}: {
  text: string;
  label?: string;
  /** Accessible name when several copy buttons sit on one page ("Copy headline 2"). */
  srLabel?: string;
  toastMessage?: string;
  size?: "sm" | "md";
  variant?: "secondary" | "primary" | "ghost";
}) {
  const [copied, setCopied] = useState(false);
  const toast = useToast();

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast(toastMessage);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast("Couldn't copy. Select the text and copy it manually.", "error");
    }
  }

  return (
    <Button variant={variant} size={size} onClick={copy} aria-label={copied ? "Copied" : (srLabel ?? label)}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={copied ? "y" : "n"}
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.6 }}
          transition={{ duration: 0.15 }}
          className="inline-flex"
        >
          {copied ? <Check className="h-4 w-4 text-success" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
        </motion.span>
      </AnimatePresence>
      {copied ? "Copied" : label}
    </Button>
  );
}

/** A titled block of generated text with a copy button and optional footer (e.g. a character count). */
export function CopyBlock({
  title,
  text,
  srLabel,
  footer,
  className,
}: {
  title: string;
  text: string;
  srLabel?: string;
  footer?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("rounded-card border border-border bg-surface p-5 shadow-card", className)}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-xs font-medium uppercase tracking-wide text-accent-text">{title}</h3>
        <CopyButton text={text} srLabel={srLabel ?? `Copy ${title.toLowerCase()}`} />
      </div>
      <p className="mt-3 whitespace-pre-wrap break-words text-fg">{text}</p>
      {footer && <div className="mt-3 text-xs text-fg-muted">{footer}</div>}
    </div>
  );
}
