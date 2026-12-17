import { Schema, Types, model, type HydratedDocument, type InferSchemaType } from "mongoose";

/**
 * One Code Quest submission. Tests run in the user's browser sandbox, so `passed`/`total` are
 * reported by the client: this is a practice log, not a contest judge (see code.service.ts).
 */
export const CODE_LIMITS = { code: 20_000, snippets: 50, snippetTitle: 80 } as const;

const codeSubmissionSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", required: true },
    slug: { type: String, required: true, trim: true, maxlength: 80 },
    passed: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 1 },
    code: { type: String, required: true, maxlength: CODE_LIMITS.code },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

codeSubmissionSchema.index({ userId: 1, createdAt: -1 });
codeSubmissionSchema.index({ userId: 1, slug: 1 });

export type CodeSubmission = InferSchemaType<typeof codeSubmissionSchema> & { createdAt: Date };
export type CodeSubmissionDoc = HydratedDocument<CodeSubmission>;
export const CodeSubmissionModel = model("CodeSubmission", codeSubmissionSchema);
