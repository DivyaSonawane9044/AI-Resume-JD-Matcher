import type { Request, Response } from "express";
import { UserModel, toPublicUser } from "../models/User.js";
import { clearAuthCookie, hashPassword, setAuthCookie, verifyPassword } from "../services/auth.service.js";
import { DEMO_EMAIL } from "../services/seed.service.js";
import { AppError } from "../utils/AppError.js";
import type { LoginInput, SignupInput } from "../schemas/auth.schema.js";

export async function signup(req: Request, res: Response) {
  const { name, email, password } = req.body as SignupInput;

  if (await UserModel.exists({ email })) {
    throw AppError.conflict("An account with this email already exists. Try logging in.");
  }
  const user = await UserModel.create({ name, email, passwordHash: await hashPassword(password) });

  setAuthCookie(res, user.id);
  res.status(201).json({ user: toPublicUser(user) });
}

export async function login(req: Request, res: Response) {
  const { email, password } = req.body as LoginInput;
  const user = await UserModel.findOne({ email }).select("+passwordHash");

  // Same message for unknown email and wrong password: don't reveal which emails exist.
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    throw new AppError(401, "Email or password is incorrect.", "INVALID_CREDENTIALS");
  }

  setAuthCookie(res, user.id);
  res.json({ user: toPublicUser(user) });
}

/** One-click login into the seeded demo account. */
export async function demoLogin(_req: Request, res: Response) {
  const user = await UserModel.findOne({ email: DEMO_EMAIL });
  if (!user) throw new AppError(503, "The demo account isn't available right now.", "DEMO_UNAVAILABLE");

  setAuthCookie(res, user.id);
  res.json({ user: toPublicUser(user) });
}

export function logout(_req: Request, res: Response) {
  clearAuthCookie(res);
  res.status(204).end();
}

export async function me(req: Request, res: Response) {
  const user = await UserModel.findById(req.userId);
  if (!user) {
    clearAuthCookie(res);
    throw AppError.unauthorized();
  }
  res.json({ user: toPublicUser(user) });
}
