import { Schema, Types, model, type HydratedDocument, type InferSchemaType } from "mongoose";
import { COMMUNITY_LIMITS, reportSchema } from "./CommunityPost.js";

/** A reply on a Community post. `userId` is the author (covered by privacy export/delete). */
const communityCommentSchema = new Schema(
  {
    postId: { type: Types.ObjectId, ref: "CommunityPost", required: true },
    userId: { type: Types.ObjectId, ref: "User", required: true, index: true },
    authorName: { type: String, required: true, trim: true, maxlength: 80 },
    body: { type: String, required: true, trim: true, minlength: 1, maxlength: COMMUNITY_LIMITS.commentMax },
    upvotes: { type: [{ type: Types.ObjectId, ref: "User" }], default: [] },
    upvoteCount: { type: Number, default: 0 },
    reports: { type: [reportSchema], default: [] },
    hidden: { type: Boolean, default: false },
  },
  { timestamps: true },
);

communityCommentSchema.index({ postId: 1, createdAt: 1 });

export type CommunityComment = InferSchemaType<typeof communityCommentSchema>;
export type CommunityCommentDoc = HydratedDocument<CommunityComment>;
export const CommunityCommentModel = model("CommunityComment", communityCommentSchema);
