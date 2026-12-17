import { useId, type ReactNode } from "react";
import { motion } from "framer-motion";
import { Award, BriefcaseBusiness, ExternalLink, FolderGit2, Globe, GraduationCap, Mail, MapPin, Phone, Sparkles, UserRound } from "lucide-react";
import { cn } from "../../lib/cn";
import { fadeUp, staggerContainer } from "../../lib/motion";
import { ACCENT_STYLES, formatPeriod, initials } from "../../lib/career/portfolio";
import type { PortfolioView as View } from "../../types/career/portfolio";

/**
 * One-page portfolio, shared by the public page (/p/:slug) and the editor's live preview.
 * `variant="preview"` starts headings at h2 (the editor already has an h1) and tightens spacing.
 * Every section renders only when its key is present (hidden sections are absent) and non-empty.
 */
export function PortfolioView({ view, variant = "page" }: { view: View; variant?: "page" | "preview" }) {
  const uid = useId();
  const accent = ACCENT_STYLES[view.accent] ?? ACCENT_STYLES.violet;
  const isPage = variant === "page";
  const H1 = isPage ? "h1" : "h2";
  const H2 = isPage ? "h2" : "h3";
  const H3 = isPage ? "h3" : "h4";

  const contact = [
    view.location && { icon: MapPin, label: view.location, href: undefined },
    view.email && { icon: Mail, label: view.email, href: `mailto:${view.email}` },
    view.phone && { icon: Phone, label: view.phone, href: `tel:${view.phone.replace(/[^\d+]/g, "")}` },
  ].filter(Boolean) as { icon: typeof MapPin; label: string; href?: string }[];

  const section = (key: string, title: string, icon: ReactNode, body: ReactNode) => (
    <motion.section variants={fadeUp} aria-labelledby={`${uid}-${key}`} className="portfolio-card rounded-card border border-border bg-surface p-5 shadow-card sm:p-6">
      <H2 id={`${uid}-${key}`} className="flex items-center gap-2 text-lg font-semibold tracking-tight text-fg">
        <span aria-hidden className={cn("inline-flex h-8 w-8 items-center justify-center rounded-lg", accent.soft, accent.text)}>
          {icon}
        </span>
        {title}
      </H2>
      <div className="mt-4">{body}</div>
    </motion.section>
  );

  const hasSkills = !!view.skills?.length;
  const hasExperience = !!view.experience?.length;
  const hasProjects = !!view.projects?.length;
  const hasEducation = !!view.education?.length || !!view.certifications?.length;

  return (
    <motion.div variants={staggerContainer(0.07)} initial="initial" animate="animate" className={cn("space-y-5", isPage && "sm:space-y-6")}>
      {/* Hero */}
      <motion.header variants={fadeUp} className="portfolio-card relative overflow-hidden rounded-card border border-border bg-surface shadow-card">
        <div aria-hidden className={cn("h-20 sm:h-24", accent.soft)} />
        <div className={cn("px-5 pb-6 sm:px-8", isPage && "sm:pb-8")}>
          <div className="-mt-12 flex flex-col gap-4 sm:-mt-14 sm:flex-row sm:items-end sm:gap-6">
            {view.photo ? (
              <img
                src={view.photo}
                alt={`Photo of ${view.name}`}
                className={cn("h-24 w-24 shrink-0 rounded-full object-cover ring-4 ring-offset-2 ring-offset-surface sm:h-28 sm:w-28", accent.ring)}
              />
            ) : (
              <span
                aria-hidden
                className={cn(
                  "inline-flex h-24 w-24 shrink-0 items-center justify-center rounded-full border-4 border-surface text-2xl font-semibold sm:h-28 sm:w-28 sm:text-3xl",
                  accent.soft,
                  accent.text,
                )}
              >
                {initials(view.name)}
              </span>
            )}
            <div className="min-w-0">
              <H1 className={cn("break-words font-semibold tracking-tight text-fg", isPage ? "text-3xl sm:text-4xl" : "text-2xl")}>{view.name}</H1>
              {view.headline && <p className={cn("mt-1 break-words font-medium", accent.text, isPage ? "text-lg" : "text-base")}>{view.headline}</p>}
            </div>
          </div>

          {(contact.length > 0 || !!view.links?.length) && (
            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              {contact.length > 0 && (
                <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-fg-muted" aria-label="Contact">
                  {contact.map(({ icon: Icon, label, href }) => (
                    <li key={label} className="flex min-w-0 items-center gap-1.5">
                      <Icon className="h-4 w-4 shrink-0" aria-hidden />
                      {href ? (
                        <a href={href} className="break-all underline-offset-4 hover:text-fg hover:underline">
                          {label}
                        </a>
                      ) : (
                        <span className="break-words">{label}</span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {!!view.links?.length && (
                <ul className="flex flex-wrap gap-2" aria-label="Links">
                  {view.links.map((l) => (
                    <li key={l.url}>
                      <a
                        href={l.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-fg shadow-sm transition-colors duration-150 hover:border-border-strong hover:bg-surface-2"
                      >
                        <Globe className="h-4 w-4" aria-hidden />
                        {l.label}
                        <span className="sr-only">(opens in a new tab)</span>
                        <span className="hidden print:inline">: {l.url}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </motion.header>

      {view.about &&
        section(
          "about",
          "About",
          <UserRound className="h-4 w-4" />,
          <p className="whitespace-pre-line break-words leading-relaxed text-fg">{view.about}</p>,
        )}

      {hasSkills &&
        section(
          "skills",
          "Skills",
          <Sparkles className="h-4 w-4" />,
          <ul className="flex flex-wrap gap-2">
            {view.skills!.map((s) => (
              <li key={s.name} className={cn("rounded-full px-3 py-1 text-sm font-medium", accent.soft, accent.text)}>
                {s.name}
              </li>
            ))}
          </ul>,
        )}

      {hasExperience &&
        section(
          "experience",
          "Experience",
          <BriefcaseBusiness className="h-4 w-4" />,
          <ol className="relative space-y-6">
            <span aria-hidden className={cn("absolute bottom-2 left-[5px] top-2 w-0.5 rounded-full", accent.line)} />
            {view.experience!.map((e, i) => (
              <li key={`${e.company}-${e.title}-${i}`} className="relative pl-7">
                <span aria-hidden className={cn("absolute left-0 top-1.5 h-3 w-3 rounded-full ring-4 ring-surface", accent.dot)} />
                <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                  <H3 className="break-words font-semibold text-fg">
                    {e.title}
                    {e.company && <span className="font-normal text-fg-muted"> · {e.company}</span>}
                  </H3>
                  <p className="shrink-0 text-sm tabular-nums text-fg-muted">{formatPeriod(e.startDate, e.endDate, e.current)}</p>
                </div>
                {(e.location || e.kind === "internship") && (
                  <p className="mt-0.5 text-sm text-fg-muted">{[e.kind === "internship" ? "Internship" : "", e.location].filter(Boolean).join(" · ")}</p>
                )}
                {e.bullets.length > 0 && (
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-fg marker:text-fg-subtle">
                    {e.bullets.map((b, j) => (
                      <li key={j} className="break-words">
                        {b}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>,
        )}

      {hasProjects &&
        section(
          "projects",
          "Projects",
          <FolderGit2 className="h-4 w-4" />,
          <ul className={cn("grid gap-4", isPage && "sm:grid-cols-2")}>
            {view.projects!.map((p) => (
              <li key={p.name} className="flex min-w-0 flex-col rounded-xl border border-border bg-surface-2/60 p-4">
                <H3 className="break-words font-semibold text-fg">{p.name}</H3>
                {p.description && <p className="mt-1.5 break-words text-sm text-fg-muted">{p.description}</p>}
                {p.tech.length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-1.5" aria-label={`${p.name} technologies`}>
                    {p.tech.map((t) => (
                      <li key={t} className="rounded-full border border-border bg-surface px-2 py-0.5 text-xs font-medium text-fg-muted">
                        {t}
                      </li>
                    ))}
                  </ul>
                )}
                {p.url && (
                  <a
                    href={p.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn("mt-3 inline-flex items-center gap-1.5 self-start text-sm font-medium underline-offset-4 hover:underline", accent.text)}
                  >
                    View project
                    <span className="sr-only">: {p.name} (opens in a new tab)</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                  </a>
                )}
              </li>
            ))}
          </ul>,
        )}

      {hasEducation &&
        section(
          "education",
          "Education",
          <GraduationCap className="h-4 w-4" />,
          <div className="space-y-4">
            {!!view.education?.length && (
              <ul className="space-y-3">
                {view.education.map((e, i) => (
                  <li key={i} className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                    <div className="min-w-0">
                      <p className="break-words font-medium text-fg">{e.qualification || e.institution}</p>
                      {e.qualification && e.institution && <p className="break-words text-sm text-fg-muted">{e.institution}</p>}
                    </div>
                    <p className="shrink-0 text-sm tabular-nums text-fg-muted">{[e.grade, e.graduationYear].filter(Boolean).join(" · ")}</p>
                  </li>
                ))}
              </ul>
            )}
            {!!view.certifications?.length && (
              <ul className="space-y-2 border-t border-border pt-4" aria-label="Certifications">
                {view.certifications.map((c, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm">
                    <Award className={cn("mt-0.5 h-4 w-4 shrink-0", accent.text)} aria-hidden />
                    <span className="min-w-0 break-words text-fg">
                      {c.url ? (
                        <a href={c.url} target="_blank" rel="noopener noreferrer" className="font-medium underline-offset-4 hover:underline">
                          {c.name}
                          <span className="sr-only"> (opens in a new tab)</span>
                        </a>
                      ) : (
                        <span className="font-medium">{c.name}</span>
                      )}
                      {(c.issuer || c.year) && <span className="text-fg-muted"> · {[c.issuer, c.year].filter(Boolean).join(", ")}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>,
        )}
    </motion.div>
  );
}
