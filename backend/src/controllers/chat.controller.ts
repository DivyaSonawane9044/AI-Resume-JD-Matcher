import type { Request, Response } from "express";
import { isValidObjectId } from "mongoose";
import { AnalysisModel, type AnalysisDoc } from "../models/Analysis.js";
import { ChatMessageModel } from "../models/ChatMessage.js";
import { chatRequestSchema } from "../schemas/chat.schema.js";
import type { AnalysisResult } from "../schemas/analysis.schema.js";
import { streamChat, type ChatContext, type ChatTurn } from "../services/ai.js";
import { AppError } from "../utils/AppError.js";
import { logger } from "../utils/logger.js";

async function ownedAnalysis(userId: string, analysisId: string | undefined) {
  if (!analysisId || !isValidObjectId(analysisId)) throw AppError.notFound("Analysis not found.");
  const analysis = await AnalysisModel.findOne({ _id: analysisId, userId });
  if (!analysis) throw AppError.notFound("Analysis not found.");
  return analysis;
}

function toContext(a: AnalysisDoc): ChatContext {
  const r = a.result as AnalysisResult;
  return {
    jobTitle: a.jobTitle,
    score: a.score,
    summary: r.summary,
    matched: r.matchedKeywords,
    missing: r.missingKeywords,
    sections: Object.fromEntries(Object.entries(r.sections).map(([k, v]) => [k, { score: v.score, feedback: v.feedback }])),
    bullets: r.bulletRewrites.map(({ original, improved }) => ({ original, improved })),
    resumeExcerpt: a.resumeText.slice(0, 4000),
  };
}

const toMessageDTO = (m: { _id: unknown; role: string; content: string; source?: string | null; createdAt: Date }) => ({
  id: String(m._id),
  role: m.role,
  content: m.content,
  source: m.source ?? null,
  createdAt: m.createdAt,
});

export async function history(req: Request, res: Response) {
  const analysis = await ownedAnalysis(req.userId!, req.params.analysisId as string | undefined);
  const messages = await ChatMessageModel.find({ analysisId: analysis._id }).sort({ createdAt: 1 }).limit(200).lean();
  res.json({ messages: messages.map(toMessageDTO) });
}

export async function clear(req: Request, res: Response) {
  const analysis = await ownedAnalysis(req.userId!, req.params.analysisId as string | undefined);
  await ChatMessageModel.deleteMany({ analysisId: analysis._id });
  res.status(204).end();
}

/**
 * Streams the reply as Server-Sent Events over a POST response:
 *   event: meta  {source, mockReason?}   → once, before text
 *   event: delta {text}                  → many
 *   event: done  {id}                    → once, after the assistant message is saved
 *   event: error {message}               → if the stream fails midway
 */
export async function send(req: Request, res: Response) {
  const { analysisId, message, language } = chatRequestSchema.parse(req.body);
  const analysis = await ownedAnalysis(req.userId!, analysisId);

  const previous = await ChatMessageModel.find({ analysisId: analysis._id }).sort({ createdAt: -1 }).limit(12).lean();
  const turns: ChatTurn[] = previous.reverse().map((m) => ({ role: m.role as ChatTurn["role"], content: m.content }));

  await ChatMessageModel.create({ analysisId: analysis._id, userId: req.userId, role: "user", content: message });
  const reply = await streamChat(toContext(analysis), turns, message, language);

  res.status(200).set({
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no", // don't let proxies buffer the stream
  });
  res.flushHeaders();

  const sse = (event: string, data: unknown) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  let closed = false;
  req.on("close", () => (closed = true));

  sse("meta", reply.source === "gemini" ? { source: "gemini" } : { source: "mock", mockReason: reply.mockReason });

  let text = "";
  try {
    for await (const chunk of reply.stream) {
      text += chunk;
      if (closed) break; // user closed the panel: stop spending tokens
      sse("delta", { text: chunk });
    }
  } catch (err) {
    logger.warn("Chat stream failed midway:", (err as Error).message);
    if (!text) text = "Sorry, I lost my train of thought. Please ask that again.";
    if (!closed) sse("error", { message: "The reply was interrupted. Please try again." });
  }

  const saved = text.trim()
    ? await ChatMessageModel.create({ analysisId: analysis._id, userId: req.userId, role: "assistant", content: text.trim().slice(0, 8000), source: reply.source })
    : null;
  if (!closed) sse("done", { id: saved ? String(saved._id) : null });
  res.end();
}
