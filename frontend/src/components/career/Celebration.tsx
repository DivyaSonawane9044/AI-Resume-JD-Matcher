import { motion, useReducedMotion } from "framer-motion";
import { PartyPopper } from "lucide-react";

const COLORS = ["var(--brand)", "var(--success)", "var(--warning)", "var(--accent)", "var(--danger)"];

/**
 * A small confetti burst around its parent (position the parent `relative`).
 * Reduced-motion users get a static icon instead of flying pieces. Decorative only.
 */
export function Celebration({ burstKey }: { burstKey: number }) {
  const reduce = useReducedMotion();
  if (reduce) {
    return (
      <span className="pointer-events-none absolute -top-2 right-2 text-warning" aria-hidden>
        <PartyPopper className="h-5 w-5" />
      </span>
    );
  }
  return (
    <span key={burstKey} className="pointer-events-none absolute inset-0 overflow-visible" aria-hidden>
      {Array.from({ length: 14 }, (_, i) => {
        const angle = (i / 14) * Math.PI * 2;
        const dist = 48 + (i % 3) * 18;
        return (
          <motion.span
            key={i}
            className="absolute left-1/2 top-1/2 block h-2 w-1.5 rounded-sm"
            style={{ backgroundColor: COLORS[i % COLORS.length] }}
            initial={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 1 }}
            animate={{ x: Math.cos(angle) * dist, y: Math.sin(angle) * dist - 10, opacity: 0, rotate: 200, scale: 0.6 }}
            transition={{ duration: 0.9, ease: "easeOut" }}
          />
        );
      })}
    </span>
  );
}
