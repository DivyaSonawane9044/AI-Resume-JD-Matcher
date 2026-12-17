import type { ReactNode } from "react";
import { AnimatePresence, motion, type TargetAndTransition, type Transition } from "framer-motion";
import avatarSrc from "../../assets/divya/divya-avatar.webp";
import fullSrc from "../../assets/divya/divya-full.webp";
import type { DivyaMood } from "../../lib/divya";
import { cn } from "../../lib/cn";

type Props = {
  mood?: DivyaMood;
  /** "avatar" = round head-and-shoulders crop, "full" = upper body (hero). */
  variant?: "avatar" | "full";
  size?: number;
  className?: string;
  /** Decorative uses (next to text that already says the same) should hide her from screen readers. */
  decorative?: boolean;
};

const moodLabel: Record<DivyaMood, string> = {
  idle: "Divya, your resume assistant",
  thinking: "Divya is thinking",
  happy: "Divya, delighted with your score",
  encouraging: "Divya, cheering you on",
  waving: "Divya waving hello",
};

/** Body motion per mood. Loops are gentle; MotionConfig(reducedMotion="user") turns them off. */
const bodyMotion: Record<DivyaMood, { animate: TargetAndTransition; transition: Transition }> = {
  idle: { animate: { y: [0, -3, 0] }, transition: { duration: 4, repeat: Infinity, ease: "easeInOut" } },
  thinking: { animate: { rotate: [0, -3, -3, 0], y: [0, -1, -1, 0] }, transition: { duration: 2.4, repeat: Infinity, ease: "easeInOut" } },
  happy: { animate: { y: [0, -7, 0, -4, 0] }, transition: { duration: 0.9, repeat: Infinity, repeatDelay: 2.2, ease: "easeOut" } },
  encouraging: { animate: { rotate: [0, 2, -2, 0] }, transition: { duration: 1.6, repeat: Infinity, repeatDelay: 1.4, ease: "easeInOut" } },
  waving: { animate: { y: [0, -3, 0] }, transition: { duration: 3, repeat: Infinity, ease: "easeInOut" } },
};

/**
 * Divya: the app's assistant, from an illustration of the developer with the background removed.
 * Moods are shown with motion plus a small overlay (thought bubble, sparkles, heart, waving hand),
 * so the state is readable even when motion is reduced.
 */
export function Divya({ mood = "idle", variant = "avatar", size = 96, className, decorative = false }: Props) {
  const isAvatar = variant === "avatar";
  const height = isAvatar ? size : Math.round(size * 1.56);
  const m = bodyMotion[mood];

  return (
    <div
      className={cn("relative inline-block shrink-0", className)}
      style={{ width: size, height }}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : moodLabel[mood]}
      aria-hidden={decorative || undefined}
    >
      <motion.div className="h-full w-full" animate={m.animate} transition={m.transition} style={{ originY: 1 }}>
        {isAvatar ? (
          <div className="h-full w-full overflow-hidden rounded-full bg-accent-soft ring-2 ring-surface">
            <img src={avatarSrc} alt="" width={size} height={size} className="h-full w-full object-cover object-top" draggable={false} />
          </div>
        ) : (
          <img src={fullSrc} alt="" width={size} height={height} className="h-full w-full object-contain object-bottom" draggable={false} />
        )}
      </motion.div>

      <AnimatePresence mode="wait">
        <motion.div
          key={mood}
          className="pointer-events-none absolute inset-0"
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.6 }}
          transition={{ type: "spring", stiffness: 420, damping: 24 }}
        >
          <MoodOverlay mood={mood} size={size} />
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function MoodOverlay({ mood, size }: { mood: DivyaMood; size: number }) {
  const badge = Math.max(18, Math.round(size * 0.34));
  const pos = (children: ReactNode, style: React.CSSProperties) => (
    <span className="absolute flex items-center justify-center" style={style}>
      {children}
    </span>
  );

  switch (mood) {
    case "thinking":
      return pos(
        <span className="flex items-center gap-[3px] rounded-full border border-border bg-surface px-2 py-1.5 shadow-card">
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="block rounded-full bg-brand"
              style={{ width: Math.max(4, size * 0.05), height: Math.max(4, size * 0.05) }}
              animate={{ y: [0, -3, 0], opacity: [0.5, 1, 0.5] }}
              transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }}
            />
          ))}
        </span>,
        { top: -badge * 0.25, right: -badge * 0.45 },
      );
    case "happy":
      return (
        <>
          {[
            { top: "-4%", right: "-6%", s: 1, d: 0 },
            { top: "28%", right: "-14%", s: 0.65, d: 0.25 },
            { top: "2%", left: "-10%", s: 0.75, d: 0.5 },
          ].map(({ s, d, ...p }, i) => (
            <motion.svg
              key={i}
              viewBox="0 0 24 24"
              className="absolute text-warning"
              style={{ ...p, width: badge * s, height: badge * s }}
              animate={{ scale: [0.7, 1.1, 0.7], rotate: [0, 20, 0] }}
              transition={{ duration: 1.6, repeat: Infinity, delay: d }}
              aria-hidden
            >
              <path fill="currentColor" d="M12 2l2.1 6.5L21 10l-6.9 2.1L12 19l-2.1-6.9L3 10l6.9-1.5z" />
            </motion.svg>
          ))}
        </>
      );
    case "encouraging":
      return pos(
        <motion.span
          className="flex items-center justify-center rounded-full bg-accent text-accent-fg shadow-card"
          style={{ width: badge, height: badge }}
          animate={{ scale: [1, 1.15, 1] }}
          transition={{ duration: 1.2, repeat: Infinity, repeatDelay: 0.6 }}
        >
          <svg viewBox="0 0 24 24" style={{ width: badge * 0.55, height: badge * 0.55 }} aria-hidden>
            <path fill="currentColor" d="M12 21s-7.5-4.6-9.6-9.2C1 8.6 3 5 6.4 5c2 0 3.6 1.2 4.4 2.6h2.4C14 6.2 15.6 5 17.6 5 21 5 23 8.6 21.6 11.8 19.5 16.4 12 21 12 21z" />
          </svg>
        </motion.span>,
        { bottom: 0, right: -badge * 0.2 },
      );
    case "waving":
      return pos(
        <motion.span
          className="block select-none leading-none"
          style={{ fontSize: badge * 0.95, originX: 0.7, originY: 0.9 }}
          animate={{ rotate: [0, 18, -8, 18, -4, 12, 0] }}
          transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 1.2 }}
        >
          👋
        </motion.span>,
        { top: size * 0.05, right: -badge * 0.55 },
      );
    default:
      return null;
  }
}
