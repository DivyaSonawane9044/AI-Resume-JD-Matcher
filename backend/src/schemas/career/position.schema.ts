import { z } from "zod";

export const positionRequestSchema = z.object({
  targetRoles: z
    .array(z.string().trim().min(2, "Each role needs at least 2 characters.").max(80))
    .max(5, "Pick up to 5 roles at a time.")
    .transform((l) => [...new Map(l.map((s) => [s.toLowerCase(), s])).values()])
    .optional(),
});
export type PositionRequest = z.infer<typeof positionRequestSchema>;

/* ── AI output ─────────────────────────────────────────────────────────────── */

const line = z.string().trim().min(1).max(300);
export const aiPositionSummarySchema = z.object({
  summary: z.string().trim().min(1).max(1200),
  strengths: z.array(line).max(4).default([]),
  nextSteps: z.array(line).max(4).default([]),
});
export type AiPositionSummary = z.infer<typeof aiPositionSummarySchema>;

export const aiPositionSummaryJsonSchema = {
  type: "object",
  properties: {
    summary: { type: "string" },
    strengths: { type: "array", items: { type: "string" }, maxItems: 4 },
    nextSteps: { type: "array", items: { type: "string" }, maxItems: 4 },
  },
  required: ["summary", "strengths", "nextSteps"],
};
