/**
 * Outgoing email. Uses the Resend REST API (https://resend.com/docs/api-reference/emails/send-email)
 * through global fetch when RESEND_API_KEY and EMAIL_FROM are set. Without them it falls back to a
 * "mock" transport that only logs the email (subject + recipient; the text body in development only).
 *
 * These two variables are read here, at call time, instead of in config/env.ts, so the feature
 * stays optional and self-contained.
 *   RESEND_API_KEY  re_…            (Resend dashboard → API keys)
 *   EMAIL_FROM      "ResumeMatch AI <reports@your-domain.com>" (a sender on a domain verified in Resend)
 */
import { logger } from "../../utils/logger.js";

export type EmailMessage = { to: string; subject: string; html: string; text: string };
export type SendResult =
  | { delivered: true; id: string | null }
  | { delivered: false; reason: "no_key" | "send_failed"; status?: number };

const RESEND_URL = "https://api.resend.com/emails";
const TIMEOUT_MS = 10_000;

function emailConfig() {
  const apiKey = process.env.RESEND_API_KEY?.trim() ?? "";
  const from = process.env.EMAIL_FROM?.trim() ?? "";
  return apiKey && from ? { apiKey, from } : null;
}

/** True when real email can be sent (both env vars set). */
export const isEmailConfigured = () => emailConfig() !== null;

/** "asha@example.com" → "a***@example.com", for logs. */
export const maskEmail = (to: string) => to.replace(/^(.)[^@]*(@.*)?$/, (_m, first: string, domain = "") => `${first}***${domain}`);

export async function sendEmail(msg: EmailMessage): Promise<SendResult> {
  const config = emailConfig();
  const isProd = process.env.NODE_ENV === "production";

  if (!config) {
    // Dev "mock" transport: show what would have been sent. Never log bodies in production.
    if (isProd) logger.info(`[email] not configured; skipped "${msg.subject}" to ${maskEmail(msg.to)}`);
    else logger.info(`[email:mock] to=${msg.to} subject="${msg.subject}"\n${msg.text}`);
    return { delivered: false, reason: "no_key" };
  }

  try {
    const res = await fetch(RESEND_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: config.from, to: [msg.to], subject: msg.subject, html: msg.html, text: msg.text }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) {
      logger.warn(`[email] Resend answered ${res.status} for "${msg.subject}" to ${maskEmail(msg.to)}`);
      return { delivered: false, reason: "send_failed", status: res.status };
    }
    const body = (await res.json().catch(() => null)) as { id?: string } | null;
    return { delivered: true, id: body?.id ?? null };
  } catch (err) {
    logger.warn(`[email] sending "${msg.subject}" to ${maskEmail(msg.to)} failed: ${(err as Error)?.message}`);
    return { delivered: false, reason: "send_failed" };
  }
}
