/** Ticked roadmap tasks, kept in this browser (keyed by roadmap id). */
const keyFor = (roadmapId: string) => `rjm-roadmap-tasks-${roadmapId}`;

export const taskKey = (skill: string, week: number, index: number) => `${skill.toLowerCase()}|${week}|${index}`;

export function loadTaskChecks(roadmapId: string): Set<string> {
  try {
    const raw = localStorage.getItem(keyFor(roadmapId));
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

export function saveTaskChecks(roadmapId: string, checks: Set<string>) {
  try {
    localStorage.setItem(keyFor(roadmapId), JSON.stringify([...checks]));
  } catch {
    /* storage unavailable: ticks last for this visit only */
  }
}
