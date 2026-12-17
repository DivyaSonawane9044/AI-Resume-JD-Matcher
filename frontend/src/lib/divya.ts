export type DivyaMood = "idle" | "thinking" | "happy" | "encouraging" | "waving";

/** Divya's mood for a score: happy at 75+, encouraging below 50 (same bands as the score ring). */
export function moodForScore(score: number): DivyaMood {
  if (score >= 75) return "happy";
  if (score < 50) return "encouraging";
  return "idle";
}

const GREETED_KEY = "rjm-divya-greeted";

/** Pure read, safe in render: has Divya already greeted this browser? */
export function hasBeenGreeted(): boolean {
  try {
    return localStorage.getItem(GREETED_KEY) === "1";
  } catch {
    return true;
  }
}

/** Side effect: call from an effect, never during render (StrictMode renders twice). */
export function markGreeted() {
  try {
    localStorage.setItem(GREETED_KEY, "1");
  } catch {
    /* storage unavailable: she'll just wave again */
  }
}
