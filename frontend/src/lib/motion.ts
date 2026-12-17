import type { Transition, Variants } from "framer-motion";

/**
 * Shared motion presets. Every duration stays under 400ms.
 * Reduced-motion users are handled globally by <MotionConfig reducedMotion="user">.
 */
export const ease = [0.22, 1, 0.36, 1] as const; // easeOutQuint-ish

export const durations = { fast: 0.15, base: 0.25, slow: 0.35 } as const;

export const pageTransition: Variants = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { duration: durations.base, ease } },
  exit: { opacity: 0, y: -4, transition: { duration: durations.fast, ease } },
};

export const staggerContainer = (stagger = 0.06): Variants => ({
  initial: {},
  animate: { transition: { staggerChildren: stagger } },
});

export const fadeUp: Variants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0, transition: { duration: durations.slow, ease } },
};

export const popIn: Variants = {
  initial: { opacity: 0, scale: 0.8 },
  animate: { opacity: 1, scale: 1, transition: { type: "spring", stiffness: 500, damping: 30 } },
};

export const spring: Transition = { type: "spring", stiffness: 400, damping: 30 };

/** Off-canvas drawer sliding in from the left (mobile nav). */
export const drawerSlide: Variants = {
  initial: { x: "-100%" },
  animate: { x: 0, transition: { duration: durations.base, ease } },
  exit: { x: "-100%", transition: { duration: durations.fast, ease } },
};

/** Backdrop fade for overlays. */
export const overlayFade: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: durations.base } },
  exit: { opacity: 0, transition: { duration: durations.fast } },
};

/** Count-up length for dashboard numbers (kept under 400ms like every other animation). */
export const COUNT_UP_MS = 350;
