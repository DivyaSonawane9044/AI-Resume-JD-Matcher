import { useEffect, useState } from "react";
import { useMediaQuery } from "../layout/useSidebar";
import { COUNT_UP_MS } from "../../lib/motion";

export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/** easeOutCubic progress (0–1) → value, rounded to whole numbers. */
export function countUpValue(target: number, progress: number): number {
  const p = Math.min(1, Math.max(0, progress));
  return Math.round(target * (1 - (1 - p) ** 3));
}

/**
 * Animates 0 → target over `duration` ms (under 400ms). With prefers-reduced-motion
 * it returns the target straight away.
 */
export function useCountUp(target: number, duration: number = COUNT_UP_MS): number {
  const reduce = useMediaQuery(REDUCED_MOTION_QUERY);
  const [value, setValue] = useState(reduce ? target : 0);

  useEffect(() => {
    if (reduce || duration <= 0) return; // the target is returned directly below
    let frame = 0;
    const start = performance.now();
    const tick = () => {
      // performance.now() rather than the rAF timestamp: same clock as `start` in every environment.
      const progress = (performance.now() - start) / duration;
      setValue(countUpValue(target, progress));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration, reduce]);

  return reduce || duration <= 0 ? target : value;
}
