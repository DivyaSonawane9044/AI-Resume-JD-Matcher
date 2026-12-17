import { Schema, model, type InferSchemaType, type HydratedDocument } from "mongoose";

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    theme: { type: String, enum: ["light", "dark", null], default: null },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export type User = InferSchemaType<typeof userSchema>;
export type UserDoc = HydratedDocument<User>;
export const UserModel = model("User", userSchema);

/** The only user fields ever sent to the client. */
export function toPublicUser(u: UserDoc) {
  return {
    id: u.id as string,
    name: u.name,
    email: u.email,
    theme: (u.theme ?? null) as "light" | "dark" | null,
    isDemo: u.isDemo,
    createdAt: u.createdAt,
  };
}
export type PublicUser = ReturnType<typeof toPublicUser>;
