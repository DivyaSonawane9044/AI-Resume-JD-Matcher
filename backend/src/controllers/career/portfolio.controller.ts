import type { Request, Response } from "express";
import { toPortfolioDTO, type PortfolioDoc } from "../../models/career/Portfolio.js";
import type { UpdatePortfolioInput } from "../../schemas/career/portfolio.schema.js";
import {
  buildEditorSource,
  generatePortfolioAbout,
  getOrCreatePortfolio,
  getPublicPortfolio,
  setPublished,
  updatePortfolio,
  type PortfolioProfile,
} from "../../services/career/portfolio.service.js";
import { AppError } from "../../utils/AppError.js";

/** Settings + everything the profile could show, so the editor can render a live preview locally. */
const body = ({ portfolio, profile }: { portfolio: PortfolioDoc; profile: PortfolioProfile }) => ({
  portfolio: toPortfolioDTO(portfolio),
  source: buildEditorSource(profile, portfolio.slug),
});

/** GET /api/portfolio: the user's portfolio, created as an unpublished draft from their profile on first use. */
export async function getMine(req: Request, res: Response) {
  res.json(body(await getOrCreatePortfolio(req.userId!)));
}

/** PATCH /api/portfolio (validated). A slug owned by someone else answers 409. */
export async function patchMine(req: Request, res: Response) {
  res.json(body(await updatePortfolio(req.userId!, req.body as UpdatePortfolioInput)));
}

export async function publish(req: Request, res: Response) {
  res.json(body(await setPublished(req.userId!, true)));
}

export async function unpublish(req: Request, res: Response) {
  res.json(body(await setPublished(req.userId!, false)));
}

/** POST /api/portfolio/generate-about: suggestions only. Nothing is saved until the user saves. */
export async function generateAbout(req: Request, res: Response) {
  const { result, meta } = await generatePortfolioAbout(req.userId!);
  res.json({ result, ...meta });
}

/** GET /api/public/portfolio/:slug (no auth). Published only; hidden sections are never sent. */
export async function getPublic(req: Request, res: Response) {
  const slug = String(req.params.slug ?? "");
  const view = await getPublicPortfolio(slug);
  if (!view) {
    res.setHeader("Cache-Control", "no-store");
    throw AppError.notFound("This portfolio doesn't exist or isn't published.");
  }
  // A few minutes of caching: unpublishing or edits show up within 5 minutes everywhere.
  res.setHeader("Cache-Control", "public, max-age=300, stale-while-revalidate=60");
  res.json({ portfolio: view });
}
