import type { Request, Response } from "express";
import { UserModel, toPublicUser } from "../../models/User.js";
import { clearAuthCookie, verifyPassword } from "../../services/auth.service.js";
import { DEMO_EMAIL } from "../../services/seed.service.js";
import {
  collectUserData,
  deleteUserData,
  EXPORT_ABOUT,
  exportFileName,
  summariseUserData,
} from "../../services/career/privacy.service.js";
import type { DeleteAccountInput } from "../../schemas/career/privacy.schema.js";
import { AppError } from "../../utils/AppError.js";
import { deleteUserFiles } from "../../services/career/fileStore.service.js";

async function currentUser(userId: string) {
  const user = await UserModel.findById(userId);
  if (!user) throw AppError.unauthorized();
  return user;
}

/** Counts per data type, for the "Your data" page. */
export async function summary(req: Request, res: Response) {
  await currentUser(req.userId!);
  const collections = await summariseUserData(req.userId!);
  res.json({ collections, total: collections.reduce((n, c) => n + c.count, 0) });
}

/** Downloads everything stored about the user as one JSON file. */
export async function exportData(req: Request, res: Response) {
  const user = await currentUser(req.userId!);
  const now = new Date();
  const body = {
    about: { ...EXPORT_ABOUT, exportedAt: now.toISOString() },
    account: toPublicUser(user),
    data: await collectUserData(user.id),
  };
  res
    .status(200)
    .set({
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${exportFileName(now)}"`,
      "Cache-Control": "no-store",
    })
    .send(JSON.stringify(body, null, 2));
}

/** Permanently deletes the account and every record linked to it. */
export async function deleteAccount(req: Request, res: Response) {
  const { password } = req.body as DeleteAccountInput;
  const user = await UserModel.findById(req.userId).select("+passwordHash");
  if (!user) throw AppError.unauthorized();

  if (user.isDemo || user.email === DEMO_EMAIL) {
    throw new AppError(403, "The demo account is shared by everyone, so it can't be deleted. Create your own account to try this.", "DEMO_ACCOUNT");
  }
  if (!(await verifyPassword(password, user.passwordHash))) {
    throw new AppError(403, "That password is incorrect.", "WRONG_PASSWORD");
  }

  await deleteUserData(user.id);
  await deleteUserFiles(user.id); // GridFS blobs (video resumes, documents)
  await UserModel.deleteOne({ _id: user._id });
  clearAuthCookie(res);
  res.status(204).end();
}
