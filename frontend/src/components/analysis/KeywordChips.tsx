import { motion } from "framer-motion";
import { Check, Plus } from "lucide-react";
import { cn } from "../../lib/cn";

type Props = { keywords: string[]; tone: "matched" | "missing"; emptyText: string };

/** Keyword chips that pop in one after another. */
export function KeywordChips({ keywords, tone, emptyText }: Props) {
  if (!keywords.length) return <p className="text-sm text-fg-muted">{emptyText}</p>;
  const Icon = tone === "matched" ? Check : Plus;

  return (
    <motion.ul
      className="flex flex-wrap gap-2"
      initial="initial"
      animate="animate"
      variants={{ animate: { transition: { staggerChildren: 0.035, delayChildren: 0.15 } } }}
    >
      {keywords.map((k) => (
        <motion.li
          key={k}
          variants={{
            initial: { opacity: 0, scale: 0.6 },
            animate: { opacity: 1, scale: 1, transition: { type: "spring", stiffness: 500, damping: 28 } },
          }}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium",
            tone === "matched" ? "bg-success-soft text-success" : "bg-danger-soft text-danger",
          )}
        >
          <Icon className="h-3.5 w-3.5" aria-hidden />
          {k}
        </motion.li>
      ))}
    </motion.ul>
  );
}
