/**
 * Company job boards we read through their ATS's public posting API.
 * This is configuration, not data: each entry only says WHERE to fetch. Every listing shown
 * comes from the live API response. Each token below was checked to respond (Dec 2026).
 *
 * Override the whole list with JOB_SOURCE_BOARDS, a comma-separated list of
 * `provider:token[:domain[:Company name]]`, e.g. `greenhouse:stripe:stripe.com,lever:paytm:paytm.com:Paytm`.
 */

export type BoardProvider = "greenhouse" | "lever" | "ashby";

export type CompanyBoard = {
  provider: BoardProvider;
  /** Board token / company slug in the provider's URL. */
  token: string;
  name: string;
  /** Website domain, for the logo and the apply-link check. */
  domain: string | null;
  industry: string;
  /** Headquartered in or hiring heavily in India. */
  india?: boolean;
};

export const COMPANY_BOARDS: CompanyBoard[] = [
  // Greenhouse: https://boards-api.greenhouse.io/v1/boards/{token}/jobs?content=true
  { provider: "greenhouse", token: "stripe", name: "Stripe", domain: "stripe.com", industry: "Fintech" },
  { provider: "greenhouse", token: "airbnb", name: "Airbnb", domain: "airbnb.com", industry: "Travel" },
  { provider: "greenhouse", token: "figma", name: "Figma", domain: "figma.com", industry: "Design software" },
  { provider: "greenhouse", token: "discord", name: "Discord", domain: "discord.com", industry: "Consumer software" },
  { provider: "greenhouse", token: "cloudflare", name: "Cloudflare", domain: "cloudflare.com", industry: "Cloud & security" },
  { provider: "greenhouse", token: "gitlab", name: "GitLab", domain: "gitlab.com", industry: "Developer tools" },
  { provider: "greenhouse", token: "dropbox", name: "Dropbox", domain: "dropbox.com", industry: "Cloud software" },
  { provider: "greenhouse", token: "coinbase", name: "Coinbase", domain: "coinbase.com", industry: "Fintech" },
  { provider: "greenhouse", token: "mongodb", name: "MongoDB", domain: "mongodb.com", industry: "Databases" },
  { provider: "greenhouse", token: "elastic", name: "Elastic", domain: "elastic.co", industry: "Search & observability" },
  { provider: "greenhouse", token: "twilio", name: "Twilio", domain: "twilio.com", industry: "Communications APIs" },
  { provider: "greenhouse", token: "datadog", name: "Datadog", domain: "datadoghq.com", industry: "Observability" },
  { provider: "greenhouse", token: "grafanalabs", name: "Grafana Labs", domain: "grafana.com", industry: "Observability" },
  { provider: "greenhouse", token: "reddit", name: "Reddit", domain: "redditinc.com", industry: "Social media" },
  { provider: "greenhouse", token: "duolingo", name: "Duolingo", domain: "duolingo.com", industry: "Edtech" },
  { provider: "greenhouse", token: "vercel", name: "Vercel", domain: "vercel.com", industry: "Developer tools" },
  { provider: "greenhouse", token: "druva", name: "Druva", domain: "druva.com", industry: "Data protection", india: true },
  { provider: "greenhouse", token: "groww", name: "Groww", domain: "groww.in", industry: "Fintech", india: true },
  { provider: "greenhouse", token: "hackerrank", name: "HackerRank", domain: "hackerrank.com", industry: "HR tech", india: true },
  { provider: "greenhouse", token: "highradius", name: "HighRadius", domain: "highradius.com", industry: "Fintech SaaS", india: true },
  { provider: "greenhouse", token: "inmobi", name: "InMobi", domain: "inmobi.com", industry: "Adtech", india: true },

  // Lever: https://api.lever.co/v0/postings/{token}?mode=json
  { provider: "lever", token: "palantir", name: "Palantir", domain: "palantir.com", industry: "Data & AI" },
  { provider: "lever", token: "paytm", name: "Paytm", domain: "paytm.com", industry: "Fintech", india: true },
  { provider: "lever", token: "meesho", name: "Meesho", domain: "meesho.com", industry: "E-commerce", india: true },
  { provider: "lever", token: "cred", name: "CRED", domain: "cred.club", industry: "Fintech", india: true },
  { provider: "lever", token: "zeta", name: "Zeta", domain: "zeta.tech", industry: "Banking tech", india: true },

  // Ashby: https://api.ashbyhq.com/posting-api/job-board/{token}?includeCompensation=true
  { provider: "ashby", token: "ramp", name: "Ramp", domain: "ramp.com", industry: "Fintech" },
  { provider: "ashby", token: "notion", name: "Notion", domain: "notion.so", industry: "Productivity software" },
  { provider: "ashby", token: "linear", name: "Linear", domain: "linear.app", industry: "Developer tools" },
  { provider: "ashby", token: "supabase", name: "Supabase", domain: "supabase.com", industry: "Developer tools" },
  { provider: "ashby", token: "posthog", name: "PostHog", domain: "posthog.com", industry: "Product analytics" },
  { provider: "ashby", token: "replit", name: "Replit", domain: "replit.com", industry: "Developer tools" },
  { provider: "ashby", token: "elevenlabs", name: "ElevenLabs", domain: "elevenlabs.io", industry: "AI" },
  { provider: "ashby", token: "cohere", name: "Cohere", domain: "cohere.com", industry: "AI" },
  { provider: "ashby", token: "sarvam", name: "Sarvam AI", domain: "sarvam.ai", industry: "AI", india: true },
  { provider: "ashby", token: "atlan", name: "Atlan", domain: "atlan.com", industry: "Data tooling", india: true },
];

const PROVIDERS = new Set<BoardProvider>(["greenhouse", "lever", "ashby"]);

/** Parses JOB_SOURCE_BOARDS. Invalid entries are skipped (and reported) rather than crashing startup. */
export function parseBoardsOverride(raw: string): { boards: CompanyBoard[]; invalid: string[] } {
  const boards: CompanyBoard[] = [];
  const invalid: string[] = [];
  for (const entry of raw.split(",").map((s) => s.trim()).filter(Boolean)) {
    const [provider, token, domain, ...nameParts] = entry.split(":").map((s) => s.trim());
    if (!provider || !PROVIDERS.has(provider as BoardProvider) || !token || !/^[a-z0-9_.-]{1,80}$/i.test(token)) {
      invalid.push(entry);
      continue;
    }
    const known = COMPANY_BOARDS.find((b) => b.provider === provider && b.token.toLowerCase() === token.toLowerCase());
    boards.push({
      provider: provider as BoardProvider,
      token,
      name: nameParts.join(":") || known?.name || token,
      domain: domain || known?.domain || null,
      industry: known?.industry ?? "",
      india: known?.india,
    });
  }
  return { boards, invalid };
}
