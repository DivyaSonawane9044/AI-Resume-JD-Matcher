import { Schema, Types, model, type HydratedDocument } from "mongoose";

/** Per-user email notification settings. Opt-in only: nothing is emailed until the user turns it on. */
const notificationPrefsSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", required: true, unique: true },
    weeklyReportEmail: { type: Boolean, default: false, index: true },
    /** When the last weekly digest went out (or was claimed for sending). */
    lastWeeklySentAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export type NotificationPrefs = {
  userId: Types.ObjectId;
  weeklyReportEmail: boolean;
  lastWeeklySentAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};
export type NotificationPrefsDoc = HydratedDocument<NotificationPrefs>;
export const NotificationPrefsModel = model<NotificationPrefs>("NotificationPrefs", notificationPrefsSchema);

export function toNotificationPrefsDTO(p: Pick<NotificationPrefs, "weeklyReportEmail" | "lastWeeklySentAt">) {
  return { weeklyReportEmail: p.weeklyReportEmail, lastWeeklySentAt: p.lastWeeklySentAt ?? null };
}
export type NotificationPrefsDTO = ReturnType<typeof toNotificationPrefsDTO>;
