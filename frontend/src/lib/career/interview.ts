import type { QuestionType } from "../../types/career/interview";

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  technical: "Technical",
  behavioural: "Behavioural",
  hr: "HR",
  role: "Role fit",
};

export const ANSWER_MIN = 10;
export const ANSWER_MAX = 4000;

/** Same thresholds as the score ring (lib/score.ts), on a 0–10 scale. */
export function feedbackTone(score: number): "success" | "warning" | "danger" {
  if (score >= 7.5) return "success";
  if (score >= 5) return "warning";
  return "danger";
}

export function readinessMessage(readiness: number): string {
  if (readiness >= 75) return "You're interview-ready for this role. Keep your best examples fresh and go get it.";
  if (readiness >= 50) return "Nearly there. Rework the answers with the lowest scores and add measurable results.";
  return "A solid start. Practise the STAR structure and answer every question; each one raises your readiness.";
}
