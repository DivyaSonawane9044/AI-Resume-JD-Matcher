import { z } from "zod";

/** PATCH /api/notifications. */
export const updateNotificationPrefsSchema = z
  .object({ weeklyReportEmail: z.boolean({ error: "Send true or false." }) })
  .strict();

export type UpdateNotificationPrefsInput = z.infer<typeof updateNotificationPrefsSchema>;
