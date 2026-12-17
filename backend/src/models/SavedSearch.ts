import { Schema, Types, model, type HydratedDocument, type InferSchemaType } from "mongoose";

/** A named set of Explore Jobs filters. `filters` is validated by jobListQuerySchema before saving. */
const savedSearchSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    filters: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true },
);

savedSearchSchema.index({ userId: 1, createdAt: -1 });

export type SavedSearch = InferSchemaType<typeof savedSearchSchema>;
export type SavedSearchDoc = HydratedDocument<SavedSearch>;
export const SavedSearchModel = model("SavedSearch", savedSearchSchema);

export function toSavedSearchDTO(s: SavedSearchDoc) {
  return { id: s.id as string, name: s.name, filters: s.filters as Record<string, unknown>, createdAt: s.createdAt };
}
