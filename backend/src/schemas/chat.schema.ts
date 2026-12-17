import { z } from "zod";

/** Languages Divya can reply in. "hinglish" = Hindi written in Latin script. */
export const CHAT_LANGUAGES = ["en", "hi", "mr", "hinglish"] as const;
export type ChatLanguage = (typeof CHAT_LANGUAGES)[number];

export const chatRequestSchema = z.object({
  analysisId: z.string().regex(/^[a-f0-9]{24}$/i, "Invalid analysis id."),
  message: z.string().trim().min(1, "Type a message.").max(2000, "Message is too long (max 2,000 characters)."),
  language: z.enum(CHAT_LANGUAGES, "Unsupported reply language.").default("en"),
});
