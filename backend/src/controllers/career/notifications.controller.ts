import type { Request, Response } from "express";
import { UserModel } from "../../models/User.js";
import { NotificationPrefsModel, toNotificationPrefsDTO } from "../../models/career/NotificationPrefs.js";
import type { UpdateNotificationPrefsInput } from "../../schemas/career/notifications.schema.js";
import { isEmailConfigured } from "../../services/career/email.js";
import { sendWeeklyReportTo } from "../../services/career/weeklyEmail.js";
import { AppError } from "../../utils/AppError.js";

async function loadUser(userId: string) {
  const user = await UserModel.findById(userId).select("name email isDemo").lean();
  if (!user) throw AppError.unauthorized();
  return user;
}

const DEMO_MESSAGE = "Email reports are turned off for the shared demo account. Create your own account to get them.";

async function response(userId: string) {
  const [user, prefs] = await Promise.all([loadUser(userId), NotificationPrefsModel.findOne({ userId }).lean()]);
  return {
    prefs: toNotificationPrefsDTO(prefs ?? { weeklyReportEmail: false, lastWeeklySentAt: null }),
    email: { configured: isEmailConfigured(), to: user.email, available: !user.isDemo },
  };
}

/** GET /api/notifications */
export async function getPrefs(req: Request, res: Response) {
  res.json(await response(req.userId!));
}

/** PATCH /api/notifications */
export async function patchPrefs(req: Request, res: Response) {
  const { weeklyReportEmail } = req.body as UpdateNotificationPrefsInput;
  const user = await loadUser(req.userId!);
  if (weeklyReportEmail && user.isDemo) throw AppError.forbidden(DEMO_MESSAGE);
  await NotificationPrefsModel.updateOne(
    { userId: req.userId },
    { $set: { weeklyReportEmail }, $setOnInsert: { userId: req.userId, lastWeeklySentAt: null } },
    { upsert: true },
  );
  res.json(await response(req.userId!));
}

/** POST /api/notifications/test-weekly: emails this week's report to the user's own address now. */
export async function testWeekly(req: Request, res: Response) {
  const user = await loadUser(req.userId!);
  if (user.isDemo) throw AppError.forbidden(DEMO_MESSAGE);
  const result = await sendWeeklyReportTo({ id: String(user._id), name: user.name, email: user.email }, new Date());
  if (!result.delivered && result.reason === "send_failed") {
    throw new AppError(502, "We couldn't send the email right now. Please try again later.", "EMAIL_SEND_FAILED");
  }
  res.json({ delivered: result.delivered, reason: result.delivered ? null : result.reason, to: user.email });
}
