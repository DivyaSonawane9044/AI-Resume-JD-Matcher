import type { ExperienceLevel, PlatformCategory, PlatformRegion, PlatformSearch } from "../../types/network";

/*
 * Client copy of backend/src/data/applyPlatforms.ts link building, so links rebuild as the user types.
 * Keep the two in step (both are covered by tests).
 */

/** "React / Node.js Developer" → "react-node-js-developer". */
export function slugify(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const hasLocationToken = (t: string) => /\{location(Slug)?\}/.test(t);
const hasRoleToken = (t: string) => /\{role(Slug)?\}/.test(t);

function fill(template: string, role: string, location: string): string {
  return template
    .replaceAll("{roleSlug}", slugify(role))
    .replaceAll("{locationSlug}", slugify(location))
    .replaceAll("{role}", encodeURIComponent(role))
    .replaceAll("{location}", encodeURIComponent(location));
}

export type BuiltLink = { url: string; usesRole: boolean; usesLocation: boolean };

export function buildSearchLink(search: PlatformSearch, role: string, location: string): BuiltLink {
  const r = role.trim();
  const l = location.trim();
  if (!r || !slugify(r)) return { url: search.homeUrl, usesRole: false, usesLocation: false };
  if (l && slugify(l) && hasLocationToken(search.url)) {
    return { url: fill(search.url, r, l), usesRole: hasRoleToken(search.url), usesLocation: true };
  }
  const template = search.urlNoLocation ?? (hasLocationToken(search.url) ? null : search.url);
  if (!template) return { url: search.homeUrl, usesRole: false, usesLocation: false };
  return { url: fill(template, r, ""), usesRole: hasRoleToken(template), usesLocation: false };
}

export type PlatformFilterState = {
  q: string;
  categories: PlatformCategory[];
  experienceLevels: ExperienceLevel[];
  regions: PlatformRegion[];
};

type Filterable = { name: string; domain: string; description: string; categories: PlatformCategory[]; experienceLevels: ExperienceLevel[]; regions: PlatformRegion[] };

/** Any-of within a chip group, all groups together; text search on name, domain and description. */
export function filterPlatforms<T extends Filterable>(platforms: T[], f: PlatformFilterState): T[] {
  const q = f.q.trim().toLowerCase();
  const any = <V,>(want: V[], have: V[]) => !want.length || want.some((w) => have.includes(w));
  return platforms.filter(
    (p) =>
      any(f.categories, p.categories) &&
      any(f.experienceLevels, p.experienceLevels) &&
      any(f.regions, p.regions) &&
      (!q || `${p.name} ${p.domain} ${p.description}`.toLowerCase().includes(q)),
  );
}
