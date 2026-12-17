import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import type { CookieOptions, Response } from "express";
import { env } from "../config/env.js";

export const AUTH_COOKIE = "rjm_token";
const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export const hashPassword = (plain: string) => bcrypt.hash(plain, 12);
export const verifyPassword = (plain: string, hash: string) => bcrypt.compare(plain, hash);

export function signToken(userId: string): string {
  return jwt.sign({ sub: userId }, env.JWT_SECRET, { expiresIn: TOKEN_TTL_SECONDS });
}

/** Returns the user id, or null if the token is missing, expired or tampered with. */
export function verifyToken(token: string | undefined): string | null {
  if (!token) return null;
  try {
    const payload = jwt.verify(token, env.JWT_SECRET);
    return typeof payload === "object" && typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

// The frontend reaches the API through a same-origin proxy (Vite in dev, Vercel
// rewrite in prod), so the cookie is first-party and SameSite=Lax is enough.
const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: env.isProd,
  sameSite: "lax",
  path: "/",
};

export function setAuthCookie(res: Response, userId: string) {
  res.cookie(AUTH_COOKIE, signToken(userId), { ...cookieOptions, maxAge: TOKEN_TTL_SECONDS * 1000 });
}

export function clearAuthCookie(res: Response) {
  res.clearCookie(AUTH_COOKIE, cookieOptions);
}
