import { z } from "zod";
import { RESOURCE_TYPES, SKILL_STATUSES } from "../../models/career/Roadmap.js";

/* ── Requests ──────────────────────────────────────────────────────────────── */

export const gapsRequestSchema = z.object({
  /** Optional JDs for the role the user is targeting, pasted on the Roadmap page. */
  jobDescriptions: z.array(z.string().trim().min(50, "Each job description needs at least 50 characters.").max(20_000)).max(5).default([]),
});

export const createRoadmapSchema = z.object({
  targetRole: z.string().trim().min(2, "Tell us the role you're aiming for.").max(120),
  skills: z
    .array(z.string().trim().min(1).max(60))
    .min(1, "Pick at least one skill.")
    .max(6, "Pick up to 6 skills at a time.")
    .transform((l) => [...new Map(l.map((s) => [s.toLowerCase(), s])).values()]),
  hoursPerWeek: z.coerce.number().int().min(1, "At least 1 hour a week.").max(40, "40 hours a week at most."),
});
export type CreateRoadmapInput = z.infer<typeof createRoadmapSchema>;

export const skillStatusSchema = z.object({ status: z.enum(SKILL_STATUSES) });

/* ── AI output ─────────────────────────────────────────────────────────────── */

export const resourceSchema = z.object({
  title: z.string().trim().min(1).max(160),
  url: z.string().trim().url().max(500),
  type: z.enum(RESOURCE_TYPES).catch("docs"),
});

export const aiRoadmapSchema = z.object({
  skills: z.array(
    z.object({
      name: z.string().trim().min(1).max(60),
      weeks: z
        .array(
          z.object({
            focus: z.string().trim().min(1).max(200),
            tasks: z
              .array(z.string())
              .default([])
              .transform((l) => l.map((s) => s.trim()).filter(Boolean).slice(0, 6)),
            resources: z.array(resourceSchema).default([]),
          }),
        )
        .min(1)
        .max(6),
    }),
  ),
});
export type AiRoadmap = z.infer<typeof aiRoadmapSchema>;

export const aiRoadmapJsonSchema = {
  type: "object",
  properties: {
    skills: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          weeks: {
            type: "array",
            maxItems: 6,
            items: {
              type: "object",
              properties: {
                focus: { type: "string" },
                tasks: { type: "array", items: { type: "string" }, maxItems: 6 },
                resources: {
                  type: "array",
                  maxItems: 4,
                  items: {
                    type: "object",
                    properties: {
                      title: { type: "string" },
                      url: { type: "string" },
                      type: { type: "string", enum: [...RESOURCE_TYPES] },
                    },
                    required: ["title", "url", "type"],
                  },
                },
              },
              required: ["focus", "tasks", "resources"],
            },
          },
        },
        required: ["name", "weeks"],
      },
    },
  },
  required: ["skills"],
};
