import type { Request, Response } from "express";
import type { CreateSnippetInput, ExplainInput, SubmissionInput, UpdateSnippetInput } from "../../schemas/career/code.schema.js";
import { codeStats, getProblem, getProblemTests, listProblems, recordSubmission } from "../../services/career/code.service.js";
import { codeFeedback } from "../../services/career/codeFeedback.service.js";
import { createSnippet, deleteSnippet, getSnippet, listSnippets, updateSnippet } from "../../services/career/codeSnippets.service.js";

const slugParam = (req: Request) => String(req.params.slug ?? "").toLowerCase();
const idParam = (req: Request) => String(req.params.id ?? "");

/** GET /api/code/problems */
export async function problems(req: Request, res: Response) {
  res.json({ problems: await listProblems(req.userId!) });
}

/** GET /api/code/problems/:slug (visible examples only) */
export async function problem(req: Request, res: Response) {
  res.json({ problem: await getProblem(req.userId!, slugParam(req)) });
}

/** GET /api/code/problems/:slug/tests (every test; used by Submit) */
export async function problemTests(req: Request, res: Response) {
  res.setHeader("Cache-Control", "no-store");
  res.json(getProblemTests(slugParam(req)));
}

/** POST /api/code/submissions */
export async function submit(req: Request, res: Response) {
  res.status(201).json(await recordSubmission(req.userId!, req.body as SubmissionInput));
}

/** GET /api/code/stats?tzOffset=-330 (minutes, as Date#getTimezoneOffset returns) */
export async function stats(req: Request, res: Response) {
  const raw = Number(req.query.tzOffset);
  const tzOffsetMinutes = Number.isInteger(raw) && Math.abs(raw) <= 14 * 60 ? raw : 0;
  res.json(await codeStats(req.userId!, { tzOffsetMinutes }));
}

/** POST /api/code/explain: AI (or rule-based) feedback. The code is read, never run. */
export async function explain(req: Request, res: Response) {
  const { result, meta } = await codeFeedback(req.body as ExplainInput);
  res.json({ result, ...meta });
}

export async function snippetsList(req: Request, res: Response) {
  res.json(await listSnippets(req.userId!));
}

export async function snippetCreate(req: Request, res: Response) {
  res.status(201).json({ snippet: await createSnippet(req.userId!, req.body as CreateSnippetInput) });
}

export async function snippetGet(req: Request, res: Response) {
  res.json({ snippet: await getSnippet(req.userId!, idParam(req)) });
}

export async function snippetUpdate(req: Request, res: Response) {
  res.json({ snippet: await updateSnippet(req.userId!, idParam(req), req.body as UpdateSnippetInput) });
}

export async function snippetDelete(req: Request, res: Response) {
  await deleteSnippet(req.userId!, idParam(req));
  res.status(204).end();
}
