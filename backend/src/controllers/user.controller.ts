import type { Request, Response } from "express";
import { UserModel, toPublicUser } from "../models/User.js";
import { AppError } from "../utils/AppError.js";

export async function updatePreferences(req: Request, res: Response) {
  const user = await UserModel.findByIdAndUpdate(req.userId, { theme: req.body.theme }, { returnDocument: "after" });
  if (!user) throw AppError.unauthorized();
  res.json({ user: toPublicUser(user) });
}
