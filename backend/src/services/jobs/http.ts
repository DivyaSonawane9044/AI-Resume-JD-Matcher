/** JSON GET with a hard timeout. Every source request goes through here. */

export const FETCH_TIMEOUT_MS = 20_000;
const USER_AGENT = "ResumeMatchAI-JobDiscovery/1.0";

export class SourceHttpError extends Error {
  constructor(
    message: string,
    readonly status: number | null,
  ) {
    super(message);
    this.name = "SourceHttpError";
  }
}

export async function fetchJson(url: string, { timeoutMs = FETCH_TIMEOUT_MS } = {}): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(timeoutMs),
      redirect: "follow",
    });
  } catch (err) {
    const name = (err as Error)?.name;
    const reason = name === "TimeoutError" || name === "AbortError" ? `timed out after ${timeoutMs}ms` : (err as Error)?.message || "network error";
    throw new SourceHttpError(`${redact(url)}: ${reason}`, null);
  }
  if (!res.ok) {
    await res.body?.cancel().catch(() => undefined);
    throw new SourceHttpError(`${redact(url)}: HTTP ${res.status}`, res.status);
  }
  try {
    return await res.json();
  } catch {
    throw new SourceHttpError(`${redact(url)}: response was not JSON`, res.status);
  }
}

/** Keeps API keys out of logs and the source-health table. */
export function redact(url: string): string {
  return url.replace(/([?&](?:app_key|app_id|api_key|key|token)=)[^&]*/gi, "$1***");
}
