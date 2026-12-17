import { env } from "../../../config/env.js";
import { COMPANY_BOARDS, parseBoardsOverride, type CompanyBoard } from "../../../data/jobSources.js";
import { logger } from "../../../utils/logger.js";
import type { JobSource, SourceId } from "../types.js";
import { adzunaSource } from "./adzuna.js";
import { arbeitnowSource } from "./arbeitnow.js";
import { ashbySource } from "./ashby.js";
import { greenhouseSource } from "./greenhouse.js";
import { jsearchSource, parseQueries } from "./jsearch.js";
import { leverSource } from "./lever.js";
import { remotiveSource } from "./remotive.js";
import { serpapiSource } from "./serpapi.js";

export function configuredBoards(): CompanyBoard[] {
  if (!env.JOB_SOURCE_BOARDS) return COMPANY_BOARDS;
  const { boards, invalid } = parseBoardsOverride(env.JOB_SOURCE_BOARDS);
  if (invalid.length) logger.warn(`JOB_SOURCE_BOARDS: ignored invalid entries: ${invalid.join(", ")}`);
  return boards;
}

export const adzunaConfigured = () => Boolean(env.ADZUNA_APP_ID && env.ADZUNA_APP_KEY);
export const jsearchConfigured = () => Boolean(env.JSEARCH_API_KEY && parseQueries(env.JSEARCH_QUERIES).length);
export const serpapiConfigured = () => Boolean(env.SERPAPI_KEY && parseQueries(env.SERPAPI_QUERIES).length);

/** Every feed to refresh. Keyed sources without credentials are left out (see sourceCatalog). */
export function buildSources(): JobSource[] {
  const boards = configuredBoards().map((b) =>
    b.provider === "greenhouse" ? greenhouseSource(b) : b.provider === "lever" ? leverSource(b) : ashbySource(b),
  );
  const sources: JobSource[] = [...boards, remotiveSource(), arbeitnowSource()];
  if (adzunaConfigured()) sources.push(adzunaSource({ appId: env.ADZUNA_APP_ID, appKey: env.ADZUNA_APP_KEY, country: env.ADZUNA_COUNTRY }));
  if (jsearchConfigured()) sources.push(jsearchSource({ apiKey: env.JSEARCH_API_KEY, queries: parseQueries(env.JSEARCH_QUERIES), country: env.JSEARCH_COUNTRY }));
  if (serpapiConfigured()) sources.push(serpapiSource({ apiKey: env.SERPAPI_KEY, queries: parseQueries(env.SERPAPI_QUERIES), location: env.SERPAPI_LOCATION }));
  return sources;
}

/** Providers and whether each can run, for the source-health view. */
export function sourceCatalog(): { id: SourceId; configured: boolean; needs: string | null; feeds: number }[] {
  const boards = configuredBoards();
  const count = (p: string) => boards.filter((b) => b.provider === p).length;
  return [
    { id: "greenhouse", configured: count("greenhouse") > 0, needs: null, feeds: count("greenhouse") },
    { id: "lever", configured: count("lever") > 0, needs: null, feeds: count("lever") },
    { id: "ashby", configured: count("ashby") > 0, needs: null, feeds: count("ashby") },
    { id: "remotive", configured: true, needs: null, feeds: 1 },
    { id: "arbeitnow", configured: true, needs: null, feeds: 1 },
    { id: "adzuna", configured: adzunaConfigured(), needs: adzunaConfigured() ? null : "ADZUNA_APP_ID and ADZUNA_APP_KEY", feeds: adzunaConfigured() ? 1 : 0 },
    { id: "jsearch", configured: jsearchConfigured(), needs: jsearchConfigured() ? null : env.JSEARCH_API_KEY ? "JSEARCH_QUERIES" : "JSEARCH_API_KEY", feeds: jsearchConfigured() ? 1 : 0 },
    { id: "serpapi", configured: serpapiConfigured(), needs: serpapiConfigured() ? null : env.SERPAPI_KEY ? "SERPAPI_QUERIES" : "SERPAPI_KEY", feeds: serpapiConfigured() ? 1 : 0 },
  ];
}
