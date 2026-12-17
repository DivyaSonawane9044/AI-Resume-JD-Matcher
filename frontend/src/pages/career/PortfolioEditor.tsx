import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { motion } from "framer-motion";
import { Check, ExternalLink, Globe, Palette, Sparkles, UserRound } from "lucide-react";
import { Container, PageHeader } from "../../components/layout/PageHeader";
import { Card, CardDescription, CardTitle } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Badge } from "../../components/ui/Badge";
import { FormAlert } from "../../components/ui/Alert";
import { Skeleton } from "../../components/ui/Skeleton";
import { buttonClasses } from "../../components/ui/buttonStyles";
import { DemoDataBadge } from "../../components/analysis/DemoDataBadge";
import { CopyButton } from "../../components/career/CopyBlock";
import { TextArea } from "../../components/career/TextArea";
import { ToggleSwitch } from "../../components/career/ToggleSwitch";
import { PortfolioView } from "../../components/career/PortfolioView";
import { useGeneratePortfolioAbout, usePortfolio, useSetPortfolioPublished, useUpdatePortfolio } from "../../hooks/career/usePortfolio";
import { useToast } from "../../hooks/useToast";
import { ApiError } from "../../lib/api";
import { cn } from "../../lib/cn";
import { errorMessage, fieldErrors } from "../../lib/errors";
import { fadeUp, spring, staggerContainer } from "../../lib/motion";
import { ACCENT_STYLES, SECTION_LABELS, SECTION_ORDER, previewView, publicPortfolioUrl, slugError, toSlugInput } from "../../lib/career/portfolio";
import {
  PORTFOLIO_ACCENTS,
  PORTFOLIO_LIMITS,
  type PortfolioAccent,
  type PortfolioPatch,
  type PortfolioSection,
  type PortfolioSettings,
} from "../../types/career/portfolio";

type Editable = Pick<PortfolioSettings, "slug" | "headline" | "about" | "accent" | "sections">;

/** Only the fields that differ from what's saved: that's both the dirty check and the PATCH body. */
function diff(saved: Editable, draft: Partial<Editable>): PortfolioPatch {
  const out: PortfolioPatch = {};
  if (draft.slug !== undefined && draft.slug.trim() !== saved.slug) out.slug = draft.slug.trim();
  if (draft.headline !== undefined && draft.headline.trim() !== saved.headline) out.headline = draft.headline.trim();
  if (draft.about !== undefined && draft.about.trim() !== saved.about) out.about = draft.about.trim();
  if (draft.accent !== undefined && draft.accent !== saved.accent) out.accent = draft.accent;
  if (draft.sections) {
    const changed = Object.fromEntries(Object.entries(draft.sections).filter(([k, v]) => saved.sections[k as PortfolioSection] !== v));
    if (Object.keys(changed).length) out.sections = changed;
  }
  return out;
}

export default function PortfolioEditor() {
  const { data, isPending, isError, refetch } = usePortfolio();
  const save = useUpdatePortfolio();
  const setPublished = useSetPortfolioPublished();
  const generate = useGeneratePortfolioAbout();
  const toast = useToast();
  const [draft, setDraft] = useState<Partial<Editable>>({});

  if (isPending) {
    return (
      <Container>
        <PageHeader title="Public portfolio" description="A one-page portfolio built from your profile, with a link you can share." />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]" role="status" aria-label="Loading your portfolio">
          <Skeleton className="h-[28rem] rounded-card" />
          <Skeleton className="h-[28rem] rounded-card" />
        </div>
      </Container>
    );
  }
  if (isError || !data) {
    return (
      <Container>
        <PageHeader title="Public portfolio" />
        <Card className="text-center">
          <p className="text-fg">We couldn't load your portfolio.</p>
          <Button variant="secondary" className="mt-4" onClick={() => void refetch()}>
            Try again
          </Button>
        </Card>
      </Container>
    );
  }

  const saved = data.portfolio;
  const form: Editable = {
    slug: draft.slug ?? saved.slug,
    headline: draft.headline ?? saved.headline,
    about: draft.about ?? saved.about,
    accent: draft.accent ?? saved.accent,
    sections: { ...saved.sections, ...draft.sections },
  };
  const patch = diff(saved, draft);
  const dirty = Object.keys(patch).length > 0;
  const preview = previewView(data.source, form);
  const url = publicPortfolioUrl(saved.slug);

  const serverErrors = fieldErrors(save.error);
  const slugTaken = save.error instanceof ApiError && save.error.code === "SLUG_TAKEN" ? save.error.message : undefined;
  const slugProblem = draft.slug !== undefined ? slugError(form.slug) : null;
  const errorFor = (k: string) => serverErrors[k] ?? (k === "slug" ? (slugTaken ?? slugProblem ?? undefined) : undefined);
  const formError = save.isError && !Object.keys(serverErrors).length && !slugTaken ? errorMessage(save.error) : null;

  const edit = (patchDraft: Partial<Editable>) => {
    if (save.isError) save.reset();
    setDraft((d) => ({ ...d, ...patchDraft }));
  };
  const toggleSection = (key: PortfolioSection, on: boolean) => edit({ sections: { ...draft.sections, [key]: on } as Editable["sections"] });

  async function persist(): Promise<boolean> {
    if (!dirty) return true;
    if (slugProblem) return false;
    try {
      await save.mutateAsync(patch);
      setDraft({});
      return true;
    } catch {
      return false;
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (await persist()) toast("Portfolio saved");
  }

  async function onPublishChange(next: boolean) {
    // Publishing publishes what you see: save pending edits first.
    if (next && !(await persist())) return;
    setPublished.mutate(next, {
      onSuccess: () => toast(next ? "Your portfolio is live" : "Your portfolio is now private"),
      onError: (err) => toast(errorMessage(err) ?? "Couldn't change that. Please try again.", "error"),
    });
  }

  function writeWithAi() {
    generate.mutate(undefined, {
      onSuccess: (res) => {
        edit({ headline: res.result.headline, about: res.result.about });
        toast("Draft added. Review it, then save.");
      },
    });
  }

  return (
    <Container>
      <PageHeader
        title="Public portfolio"
        description="A one-page portfolio built from your profile, with a link you can share. You choose what's visible."
        actions={
          saved.published ? (
            <a href={saved.publicPath} target="_blank" rel="noopener noreferrer" className={buttonClasses({ variant: "secondary" })}>
              <ExternalLink className="h-4 w-4" aria-hidden />
              View live page
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          ) : undefined
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <motion.form onSubmit={onSubmit} noValidate variants={staggerContainer()} initial="initial" animate="animate" className="min-w-0 space-y-6">
          <FormAlert message={formError} />

          <motion.section variants={fadeUp} aria-labelledby="pf-publish">
            <Card className="space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle id="pf-publish">Sharing</CardTitle>
                <Badge tone={saved.published ? "success" : "neutral"}>{saved.published ? "Published" : "Draft"}</Badge>
              </div>
              <ToggleSwitch
                checked={saved.published}
                onChange={onPublishChange}
                busy={setPublished.isPending}
                disabled={setPublished.isPending || save.isPending || !!slugProblem}
                label="Publish my portfolio"
                description={saved.published ? "Anyone with the link can see it." : "Only you can see it, here in the preview."}
              />
              <div>
                <Input
                  label="Your link"
                  value={form.slug}
                  onChange={(e) => edit({ slug: toSlugInput(e.target.value) })}
                  maxLength={PORTFOLIO_LIMITS.slugMax}
                  autoComplete="off"
                  spellCheck={false}
                  error={errorFor("slug")}
                  hint={<span className="break-all">{publicPortfolioUrl(form.slug || "…")}</span>}
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  <CopyButton text={url} label="Copy link" srLabel="Copy public link" toastMessage="Link copied" />
                  {saved.published && (
                    <a href={saved.publicPath} target="_blank" rel="noopener noreferrer" className={buttonClasses({ variant: "ghost", size: "sm" })}>
                      <ExternalLink className="h-4 w-4" aria-hidden />
                      Open
                      <span className="sr-only">your public page (opens in a new tab)</span>
                    </a>
                  )}
                </div>
                {draft.slug !== undefined && draft.slug !== saved.slug && (
                  <p className="mt-2 text-sm text-fg-muted">Save to change your link. The old link will stop working.</p>
                )}
              </div>
            </Card>
          </motion.section>

          <motion.section variants={fadeUp} aria-labelledby="pf-intro">
            <Card className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <CardTitle id="pf-intro">Headline &amp; About</CardTitle>
                  <CardDescription>AI drafts use only what's in your profile. Edit anything before saving.</CardDescription>
                </div>
                <Button variant="secondary" size="sm" loading={generate.isPending} leftIcon={<Sparkles className="h-4 w-4" aria-hidden />} onClick={writeWithAi}>
                  Write with AI
                </Button>
              </div>
              {generate.data?.source === "mock" && <DemoDataBadge reason={generate.data.mockReason} />}
              <FormAlert message={generate.isError ? errorMessage(generate.error) : null} />
              <Input
                label="Headline"
                placeholder={data.source.headline || "e.g. Frontend Developer · React, TypeScript"}
                value={form.headline}
                onChange={(e) => edit({ headline: e.target.value })}
                maxLength={PORTFOLIO_LIMITS.headline}
                error={errorFor("headline")}
                hint={`${form.headline.length} / ${PORTFOLIO_LIMITS.headline}${!form.headline && data.source.headline ? ` · Leave empty to use “${data.source.headline}”` : ""}`}
              />
              <TextArea
                id="pf-about"
                label="About"
                value={form.about}
                onChange={(v) => edit({ about: v })}
                rows={7}
                max={PORTFOLIO_LIMITS.about}
                error={errorFor("about")}
                help="A few sentences about you, in your own voice."
              />
            </Card>
          </motion.section>

          <motion.section variants={fadeUp} aria-labelledby="pf-sections">
            <Card>
              <CardTitle id="pf-sections">What visitors see</CardTitle>
              <CardDescription>
                Content comes from{" "}
                <Link to="/profile" className="font-medium text-accent-text underline-offset-4 hover:underline">
                  My Profile
                </Link>{" "}
                and stays in sync. Email and phone are off unless you turn them on.
              </CardDescription>
              <div className="mt-5 space-y-4">
                {SECTION_ORDER.map((key) => (
                  <ToggleSwitch
                    key={key}
                    checked={form.sections[key]}
                    onChange={(on) => toggleSection(key, on)}
                    label={SECTION_LABELS[key].label}
                    description={SECTION_LABELS[key].hint}
                  />
                ))}
              </div>
            </Card>
          </motion.section>

          <motion.section variants={fadeUp} aria-labelledby="pf-accent">
            <Card>
              <CardTitle id="pf-accent" className="flex items-center gap-2">
                <Palette className="h-4 w-4 text-fg-muted" aria-hidden />
                Accent colour
              </CardTitle>
              <div role="radiogroup" aria-labelledby="pf-accent" className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {PORTFOLIO_ACCENTS.map((a: PortfolioAccent, i) => {
                  const selected = form.accent === a;
                  return (
                    <button
                      key={a}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      tabIndex={selected ? 0 : -1}
                      data-accent-option={a}
                      onClick={() => edit({ accent: a })}
                      onKeyDown={(e) => {
                        const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
                        if (!step) return;
                        e.preventDefault();
                        const next = PORTFOLIO_ACCENTS[(i + step + PORTFOLIO_ACCENTS.length) % PORTFOLIO_ACCENTS.length]!;
                        edit({ accent: next });
                        (e.currentTarget.parentElement?.querySelector(`[data-accent-option="${next}"]`) as HTMLElement | null)?.focus();
                      }}
                      className={cn(
                        "relative flex h-11 items-center justify-center gap-2 rounded-lg border text-sm font-medium transition-colors duration-150",
                        selected ? "border-transparent text-fg" : "border-border text-fg-muted hover:border-border-strong hover:text-fg",
                      )}
                    >
                      {selected && (
                        <motion.span layoutId="pf-accent-selected" transition={spring} className="absolute inset-0 rounded-lg bg-surface-2 ring-2 ring-brand" aria-hidden />
                      )}
                      <span aria-hidden className={cn("relative h-3.5 w-3.5 rounded-full", ACCENT_STYLES[a].swatch)} />
                      <span className="relative">{ACCENT_STYLES[a].label}</span>
                    </button>
                  );
                })}
              </div>
            </Card>
          </motion.section>

          <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-card border border-border bg-surface p-4 shadow-pop">
            <p className="text-sm text-fg-muted" role="status">
              {dirty ? (
                "You have unsaved changes."
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-success" aria-hidden />
                  All changes saved
                </span>
              )}
            </p>
            <div className="flex gap-2">
              {dirty && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setDraft({});
                    save.reset();
                  }}
                >
                  Discard
                </Button>
              )}
              <Button type="submit" loading={save.isPending} disabled={!dirty || !!slugProblem}>
                Save changes
              </Button>
            </div>
          </div>
        </motion.form>

        <section aria-labelledby="pf-preview" className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="pf-preview" className="flex items-center gap-2 text-base font-semibold text-fg">
              <Globe className="h-4 w-4 text-fg-muted" aria-hidden />
              Live preview
            </h2>
            {dirty && <Badge tone="warning">Unsaved changes</Badge>}
          </div>
          <div className="rounded-card border border-border bg-bg p-3 sm:p-4 lg:max-h-[calc(100dvh-9rem)] lg:overflow-y-auto">
            {!preview.about && !preview.skills?.length && !preview.experience?.length && !preview.projects?.length && (
              <p className="mb-4 flex items-start gap-2 rounded-lg bg-accent-soft px-3 py-2.5 text-sm text-accent-text">
                <UserRound className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span>
                  Your page looks empty. Add an About, or fill in skills, experience and projects in{" "}
                  <Link to="/profile" className="font-medium underline underline-offset-4">
                    My Profile
                  </Link>
                  .
                </span>
              </p>
            )}
            <PortfolioView view={preview} variant="preview" />
          </div>
        </section>
      </div>
    </Container>
  );
}
