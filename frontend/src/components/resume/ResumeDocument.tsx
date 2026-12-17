import { createContext, forwardRef, useContext, type CSSProperties, type ReactNode } from "react";
import "../../styles/resume-print.css";
import { PAGE_PX, fontStack, getTemplate, type DocumentResume, type TemplateConfig } from "../../lib/resume/templates";
import { displayUrl, entryHasContent, formatRange, sectionHasContent } from "../../lib/resume/sections";
import type { EntryItem, EntrySection, HeaderItem, ResumeSection, SkillGroup } from "../../types/resume";

const GAP = { compact: 0.68, normal: 1, relaxed: 1.32 } as const;
const PAD = { compact: 40, normal: 50, relaxed: 58 } as const;

/**
 * The one renderer behind every template. Templates are data (lib/resume/templates.ts); their look comes
 * from data-* attributes styled in styles/resume-print.css, scoped under .rdoc. Text is rendered as
 * React text nodes only (never HTML), in reading order, so a printed PDF extracts cleanly.
 */
export const ResumeDocument = forwardRef<
  HTMLElement,
  {
    resume: DocumentResume;
    photoUrl?: string | null;
    className?: string;
    id?: string;
    /** false inside another link (thumbnails): links render as plain text. */
    links?: boolean;
  }
>(function ResumeDocument({ resume, photoUrl, className, id, links = true }, ref) {
  const tpl = getTemplate(resume.templateId);
  const { theme } = resume;
  const page = PAGE_PX[theme.paperSize] ?? PAGE_PX.a4;
  const scale = theme.fontScale || 1;
  const ty = tpl.typography;
  const px = (n: number) => `${(n * scale).toFixed(2)}px`;

  const style = {
    "--r-accent": theme.accent,
    "--r-font": fontStack(theme.font),
    "--r-name": px(ty.name),
    "--r-headline": px(ty.headline),
    "--r-heading": px(ty.heading),
    "--r-body": px(ty.body),
    "--r-small": px(ty.small),
    "--r-lh": String(ty.lineHeight),
    "--r-name-weight": String(ty.nameWeight),
    "--r-tracking": `${ty.headingTracking}em`,
    "--r-gap": String(GAP[theme.spacing] ?? 1),
    "--r-pad": `${PAD[theme.spacing] ?? 50}px`,
    "--r-page-w": `${page.width}px`,
    "--r-page-h": `${page.height}px`,
  } as CSSProperties;

  const visible = resume.sections.filter((s) => s.visible && sectionHasContent(s));
  const header = visible.find((s) => s.type === "header")?.items[0] as HeaderItem | undefined;
  const headlineSection = visible.find((s) => s.type === "headline");
  const headline = headlineSection?.type === "headline" ? headlineSection.items.map((t) => t.text).filter(Boolean).join(" · ") : "";
  const body = visible.filter((s) => s.type !== "header" && s.type !== "headline");
  const showPhoto = tpl.supportsPhoto && resume.photo.show && !!photoUrl;
  const photo = showPhoto ? <img className="rdoc-photo" data-shape={resume.photo.shape} src={photoUrl!} alt="" /> : null;

  const attrs = {
    "data-template": tpl.id,
    "data-layout": tpl.layout,
    "data-header": tpl.style.header,
    "data-heading": tpl.style.heading,
    "data-skills": tpl.style.skills,
    "data-dates": tpl.style.dates,
    "data-name-case": tpl.style.nameCase,
    "data-paper": theme.paperSize,
    "data-page-mode": theme.pageMode,
    "data-spacing": theme.spacing,
  };

  if (tpl.layout === "sidebar" && tpl.style.sidebar) {
    const sb = tpl.style.sidebar;
    const side = body.filter((s) => sb.sections.includes(s.type));
    const main = body.filter((s) => !sb.sections.includes(s.type));
    return (
      <LinksContext.Provider value={links}>
        <article ref={ref} id={id} className={`rdoc ${className ?? ""}`} style={style} {...attrs} data-side={sb.side} data-tone={sb.tone} aria-label="Resume preview">
          <div className="rdoc-cols">
            <aside className="rdoc-side">
              {photo && <div className="rdoc-side-photo">{photo}</div>}
              {header && <SideContact h={header} />}
              {side.map((s) => (
                <Section key={s.id} s={s} tpl={tpl} inSidebar />
              ))}
            </aside>
            <div className="rdoc-main">
              <header className="rdoc-header">
                {header?.fullName && <h1 className="rdoc-name">{header.fullName}</h1>}
                {headline && <p className="rdoc-headline">{headline}</p>}
              </header>
              {main.map((s) => (
                <Section key={s.id} s={s} tpl={tpl} />
              ))}
            </div>
          </div>
        </article>
      </LinksContext.Provider>
    );
  }

  return (
    <LinksContext.Provider value={links}>
      <article ref={ref} id={id} className={`rdoc ${className ?? ""}`} style={style} {...attrs} aria-label="Resume preview">
        <Header h={header} headline={headline} photo={photo} tpl={tpl} />
        <div className="rdoc-body">
          {body.map((s) => (
            <Section key={s.id} s={s} tpl={tpl} />
          ))}
        </div>
      </article>
    </LinksContext.Provider>
  );
});

/* ─── Header ───────────────────────────────────────────────────────────────── */

function contactList(h: HeaderItem): { key: string; label: string; text: string; href?: string }[] {
  return [
    h.email && { key: "email", label: "Email", text: h.email, href: `mailto:${h.email}` },
    h.phone && { key: "phone", label: "Phone", text: h.phone },
    h.location && { key: "location", label: "Location", text: h.location },
    h.linkedinUrl && { key: "linkedin", label: "LinkedIn", text: displayUrl(h.linkedinUrl), href: h.linkedinUrl },
    h.githubUrl && { key: "github", label: "GitHub", text: displayUrl(h.githubUrl), href: h.githubUrl },
    h.websiteUrl && { key: "website", label: "Website", text: displayUrl(h.websiteUrl), href: h.websiteUrl },
  ].filter((x): x is { key: string; label: string; text: string; href?: string } => !!x);
}

const LinksContext = createContext(true);

function DocLink({ href, children }: { href?: string; children: ReactNode }) {
  const links = useContext(LinksContext);
  if (!href || !links) return <>{children}</>;
  return (
    <a href={href} target="_blank" rel="noreferrer noopener">
      {children}
    </a>
  );
}

const ContactValue = ({ c }: { c: { text: string; href?: string } }) => <DocLink href={c.href}>{c.text}</DocLink>;

function Header({ h, headline, photo, tpl }: { h?: HeaderItem; headline: string; photo: ReactNode; tpl: TemplateConfig }) {
  if (!h && !headline) return null;
  const contacts = h ? contactList(h) : [];
  const split = tpl.style.header === "split";
  return (
    <header className="rdoc-header">
      {photo}
      <div className="rdoc-id">
        {h?.fullName && <h1 className="rdoc-name">{h.fullName}</h1>}
        {headline && <p className="rdoc-headline">{headline}</p>}
        {!split && contacts.length > 0 && (
          <p className="rdoc-contact">
            {contacts.map((c, i) => (
              <span key={c.key}>
                {i > 0 && <span className="rdoc-sep" aria-hidden> | </span>}
                <ContactValue c={c} />
              </span>
            ))}
          </p>
        )}
      </div>
      {split && contacts.length > 0 && (
        <ul className="rdoc-contact-list">
          {contacts.map((c) => (
            <li key={c.key}>
              <ContactValue c={c} />
            </li>
          ))}
        </ul>
      )}
    </header>
  );
}

function SideContact({ h }: { h: HeaderItem }) {
  const contacts = contactList(h);
  if (!contacts.length) return null;
  return (
    <section className="rdoc-section rdoc-side-contact">
      <h2 className="rdoc-h">
        <span>Contact</span>
      </h2>
      <dl>
        {contacts.map((c) => (
          <div key={c.key}>
            <dt>{c.label}</dt>
            <dd>
              <ContactValue c={c} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/* ─── Sections ─────────────────────────────────────────────────────────────── */

function Section({ s, tpl, inSidebar = false }: { s: ResumeSection; tpl: TemplateConfig; inSidebar?: boolean }) {
  return (
    <section className="rdoc-section" data-type={s.type}>
      <h2 className="rdoc-h">
        <span>{s.title}</span>
      </h2>
      <SectionBody s={s} tpl={tpl} inSidebar={inSidebar} />
    </section>
  );
}

function SectionBody({ s, tpl, inSidebar }: { s: ResumeSection; tpl: TemplateConfig; inSidebar: boolean }) {
  switch (s.type) {
    case "header":
    case "headline":
      return null;
    case "summary":
      return (
        <>
          {s.items
            .filter((t) => t.text.trim())
            .map((t) => (
              <p key={t.id} className="rdoc-summary">
                {t.text}
              </p>
            ))}
        </>
      );
    case "skills":
      return <Skills groups={s.items.filter((g) => g.skills.length)} variant={inSidebar ? "chips" : tpl.style.skills} />;
    case "languages":
      return (
        <ul className="rdoc-langs">
          {s.items.filter(entryHasContent).map((e) => (
            <li key={e.id}>
              <span className="rdoc-strong">{e.title}</span>
              {e.subtitle && <span className="rdoc-muted"> — {e.subtitle}</span>}
            </li>
          ))}
        </ul>
      );
    default:
      return <Entries s={s} inSidebar={inSidebar} />;
  }
}

function Skills({ groups, variant }: { groups: SkillGroup[]; variant: TemplateConfig["style"]["skills"] }) {
  if (variant === "inline")
    return (
      <div className="rdoc-skills-inline">
        {groups.map((g) => (
          <p key={g.id}>
            {g.label && <span className="rdoc-strong">{g.label}: </span>}
            {g.skills.join(", ")}
          </p>
        ))}
      </div>
    );
  if (variant === "columns")
    return (
      <div className="rdoc-skills-columns">
        {groups.map((g) => (
          <div key={g.id}>
            {g.label && <p className="rdoc-skill-label">{g.label}</p>}
            <ul>
              {g.skills.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    );
  return (
    <div className="rdoc-skills-chips">
      {groups.map((g) => (
        <div key={g.id}>
          {g.label && <p className="rdoc-skill-label">{g.label}</p>}
          <ul>
            {g.skills.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function Entries({ s, inSidebar }: { s: EntrySection; inSidebar: boolean }) {
  const compact = inSidebar || s.type === "certifications";
  return (
    <div className="rdoc-entries">
      {s.items.filter(entryHasContent).map((e) => (
        <Entry key={e.id} e={e} compact={compact} isProject={s.type === "projects"} />
      ))}
    </div>
  );
}

function Entry({ e, compact, isProject }: { e: EntryItem; compact: boolean; isProject: boolean }) {
  const range = formatRange(e);
  const bullets = e.bullets.filter((b) => b.trim());
  const meta = [e.location, e.url ? displayUrl(e.url) : ""].filter(Boolean);
  return (
    <div className="rdoc-entry" data-compact={compact || undefined}>
      <div className="rdoc-entry-date">{range}</div>
      <div className="rdoc-entry-body">
        <div className="rdoc-entry-head">
          <p className="rdoc-entry-title">
            {e.title && <span className="rdoc-strong">{e.title}</span>}
            {e.subtitle && (
              <span className="rdoc-sub">
                {e.title ? (compact ? <br /> : <span aria-hidden>, </span>) : null}
                {e.subtitle}
              </span>
            )}
          </p>
          {range && <p className="rdoc-date">{range}</p>}
        </div>
        {meta.length > 0 && (
          <p className="rdoc-meta">
            {e.location}
            {e.location && e.url && <span aria-hidden> · </span>}
            {e.url && <DocLink href={e.url}>{displayUrl(e.url)}</DocLink>}
          </p>
        )}
        {e.tags.length > 0 && (
          <p className="rdoc-tags">
            <span className="rdoc-strong">{isProject ? "Tech: " : "Keywords: "}</span>
            {e.tags.join(", ")}
          </p>
        )}
        {e.description && <p className="rdoc-desc">{e.description}</p>}
        {bullets.length > 0 && (
          <ul className="rdoc-bullets">
            {bullets.map((b, i) => (
              <li key={i}>{b}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
