import { z } from "zod";
import { COMMUNITY_LIMITS as L, COMMUNITY_TAGS } from "../../models/career/CommunityPost.js";

const title = z
  .string()
  .trim()
  .min(L.titleMin, `Give your post a title of at least ${L.titleMin} characters.`)
  .max(L.titleMax, `Keep the title under ${L.titleMax} characters.`);
const body = z
  .string()
  .trim()
  .min(L.bodyMin, `Write at least ${L.bodyMin} characters.`)
  .max(L.bodyMax, `Keep it under ${L.bodyMax.toLocaleString("en")} characters.`);
const tags = z
  .array(z.enum(COMMUNITY_TAGS))
  .max(L.tagsMax, `Pick up to ${L.tagsMax} tags.`)
  .transform((t) => [...new Set(t)]);

export const createPostSchema = z.object({ title, body, tags: tags.optional() });

export const updatePostSchema = z
  .object({ title: title.optional(), body: body.optional(), tags: tags.optional() })
  .refine((o) => Object.keys(o).length > 0, "Nothing to update.");

export const createCommentSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Write a reply first.")
    .max(L.commentMax, `Keep replies under ${L.commentMax.toLocaleString("en")} characters.`),
});

export const reportSchema = z.object({
  reason: z.string().trim().min(3, "Tell us briefly what's wrong.").max(L.reasonMax),
});

export const COMMUNITY_SORTS = ["new", "top", "unanswered"] as const;

export const listPostsQuerySchema = z.object({
  sort: z.enum(COMMUNITY_SORTS).default("new"),
  tag: z.enum(COMMUNITY_TAGS).optional(),
  q: z.string().trim().max(100).optional(),
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

/** What Divya returns for "suggest an answer": a draft the user edits before posting. */
export const suggestAnswerSchema = z.object({ answer: z.string().trim().min(1).max(L.commentMax) });
export const suggestAnswerJsonSchema = {
  type: "object",
  properties: { answer: { type: "string", description: `Markdown-lite reply, at most ${L.commentMax} characters` } },
  required: ["answer"],
};

export type CreatePostInput = z.infer<typeof createPostSchema>;
export type UpdatePostInput = z.infer<typeof updatePostSchema>;
export type ListPostsQuery = z.infer<typeof listPostsQuerySchema>;
export type SuggestAnswer = z.infer<typeof suggestAnswerSchema>;
