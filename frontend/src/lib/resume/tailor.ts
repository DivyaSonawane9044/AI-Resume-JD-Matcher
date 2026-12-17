import type { TailorApplyRequest, TailorChange, TailorJobInput } from "../../types/resume";

/** The apply request: only accepted changes, and edited text only where the user changed it. */
export function buildApplyPayload(job: TailorJobInput, changes: TailorChange[], accepted: ReadonlySet<string>, edits: Readonly<Record<string, string>>): TailorApplyRequest {
  const acceptedChangeIds = changes.filter((c) => accepted.has(c.id)).map((c) => c.id);
  const outEdits: Record<string, string> = {};
  for (const c of changes) {
    const text = edits[c.id];
    if (!accepted.has(c.id) || c.kind === "skills" || text == null) continue;
    if (text.trim() && text.trim() !== c.improved.trim()) outEdits[c.id] = text.trim();
  }
  return { ...job, acceptedChangeIds, edits: outEdits };
}

export const CHANGE_LABELS: Record<TailorChange["kind"], string> = {
  summary: "Summary",
  bullet: "Bullet",
  description: "Project description",
  skills: "Skills order",
};


/** Shortest pasted job description the API accepts. */
export const MIN_JD = 80;
