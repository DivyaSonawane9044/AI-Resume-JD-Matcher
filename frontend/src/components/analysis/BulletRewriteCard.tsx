import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Check, Copy } from "lucide-react";
import type { BulletRewrite } from "../../types/api";
import { Button } from "../ui/Button";
import { useToast } from "../../hooks/useToast";

export function BulletRewriteCard({ bullet }: { bullet: BulletRewrite }) {
  const [copied, setCopied] = useState(false);
  const toast = useToast();

  async function copy() {
    try {
      await navigator.clipboard.writeText(bullet.improved);
      setCopied(true);
      toast("Bullet copied to clipboard");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast("Couldn't copy. Select the text and copy it manually.", "error");
    }
  }

  return (
    <div className="rounded-card border border-border bg-surface p-5 shadow-card">
      <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">Before</p>
      <p className="mt-1.5 text-sm text-fg-muted line-through decoration-fg-subtle/50">{bullet.original}</p>

      <p className="mt-4 text-xs font-medium uppercase tracking-wide text-accent-text">After</p>
      <p className="mt-1.5 font-medium text-fg">{bullet.improved}</p>
      {bullet.reason && <p className="mt-2 text-sm text-fg-muted">{bullet.reason}</p>}

      {bullet.needsReview && (
        <div className="mt-3 flex gap-2 rounded-lg bg-warning-soft px-3 py-2.5 text-sm text-warning">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <div>
            <p className="font-medium">Check before using</p>
            {bullet.reviewNotes.map((n) => (
              <p key={n}>{n}</p>
            ))}
          </div>
        </div>
      )}

      <div className="mt-4 flex justify-end">
        <Button variant="secondary" size="sm" onClick={copy} aria-label={copied ? "Copied" : "Copy improved bullet"}>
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
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
    </div>
  );
}
