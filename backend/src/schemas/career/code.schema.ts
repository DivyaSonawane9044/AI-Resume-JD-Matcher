import { z } from "zod";
import { CODE_LIMITS } from "../../models/career/CodeSubmission.js";

const code = z.string().max(CODE_LIMITS.code, `Keep your code under ${CODE_LIMITS.code.toLocaleString("en-US")} characters.`);

/** POST /api/code/submissions. `passed`/`total` come from the browser sandbox (see code.service.ts). */
export const submissionSchema = z
  .object({
    slug: z.string().trim().min(1).max(80),
    code: code.min(1, "Write some code first."),
    passed: z.number().int().min(0),
    total: z.number().int().min(1),
  })
  .strict()
  .refine((b) => b.passed <= b.total, { message: "passed can't be more than total.", path: ["passed"] });
export type SubmissionInput = z.infer<typeof submissionSchema>;

const title = z.string().trim().min(1, "Give the snippet a name.").max(CODE_LIMITS.snippetTitle, `Keep the name under ${CODE_LIMITS.snippetTitle} characters.`);

export const createSnippetSchema = z.object({ title, code: code.default("") }).strict();
export const updateSnippetSchema = z
  .object({ title: title.optional(), code: code.optional() })
  .strict()
  .refine((b) => b.title !== undefined || b.code !== undefined, { message: "Nothing to update." });
export type CreateSnippetInput = z.infer<typeof createSnippetSchema>;
export type UpdateSnippetInput = z.infer<typeof updateSnippetSchema>;

/** POST /api/code/explain: "Explain my code" (Code Lab) or "Review my solution" (Code Quest). */
export const explainSchema = z
  .object({
    mode: z.enum(["explain", "review"]),
    code: code.trim().min(1, "Write some code first."),
    slug: z.string().trim().max(80).optional(),
  })
  .strict();
export type ExplainInput = z.infer<typeof explainSchema>;

export const codeFeedbackSchema = z.object({
  summary: z.string().trim().min(1).max(600),
  timeComplexity: z.string().trim().max(60),
  spaceComplexity: z.string().trim().max(60),
  tips: z.array(z.string().trim().min(1).max(300)).max(6),
});
export type CodeFeedback = z.infer<typeof codeFeedbackSchema>;

export const codeFeedbackJsonSchema = {
  type: "object",
  properties: {
    summary: { type: "string", maxLength: 600 },
    timeComplexity: { type: "string", maxLength: 60 },
    spaceComplexity: { type: "string", maxLength: 60 },
    tips: { type: "array", maxItems: 6, items: { type: "string", maxLength: 300 } },
  },
  required: ["summary", "timeComplexity", "spaceComplexity", "tips"],
};
