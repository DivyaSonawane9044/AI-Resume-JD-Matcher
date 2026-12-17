import { Schema, Types, model, type HydratedDocument, type InferSchemaType } from "mongoose";
import { CODE_LIMITS } from "./CodeSubmission.js";

/** A saved Code Lab playground snippet. At most CODE_LIMITS.snippets per user (checked in the service). */
const codeSnippetSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true, maxlength: CODE_LIMITS.snippetTitle },
    code: { type: String, default: "", maxlength: CODE_LIMITS.code },
  },
  { timestamps: true },
);

codeSnippetSchema.index({ userId: 1, updatedAt: -1 });

export type CodeSnippet = InferSchemaType<typeof codeSnippetSchema>;
export type CodeSnippetDoc = HydratedDocument<CodeSnippet>;
export const CodeSnippetModel = model("CodeSnippet", codeSnippetSchema);

export function toSnippetDTO(s: CodeSnippetDoc) {
  return { id: s.id as string, title: s.title, code: s.code, createdAt: s.createdAt, updatedAt: s.updatedAt };
}
export type CodeSnippetDTO = ReturnType<typeof toSnippetDTO>;
