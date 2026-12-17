import { useId, type ReactNode } from "react";
import { Link } from "react-router";
import { Check, ShieldCheck, ShieldAlert } from "lucide-react";
import { cn } from "../../lib/cn";
import { fieldClasses } from "../ui/Input";
import { ACCENT_SWATCHES, FONT_OPTIONS, LAYOUT_LABELS, TEMPLATES, getTemplate } from "../../lib/resume/templates";
import { switchTemplate } from "../../lib/resume/edit";
import type { FontFamily, PageMode, PaperSize, PhotoShape, ResumeDraft, Spacing } from "../../types/resume";
import type { Update } from "./ResumeEditor";

/** Design: template, colour, font, size, spacing, page mode and size, photo. */
export function DesignPanel({ draft, update, hasProfilePhoto }: { draft: ResumeDraft; update: Update; hasProfilePhoto: boolean }) {
  const tpl = getTemplate(draft.templateId);
  const setTheme = (patch: Partial<ResumeDraft["theme"]>) => update((d) => ({ ...d, theme: { ...d.theme, ...patch } }));
  const setPhoto = (patch: Partial<ResumeDraft["photo"]>) => update((d) => ({ ...d, photo: { ...d.photo, ...patch } }));
  const templateSelectId = useId();
  const fontId = useId();
  const sizeId = useId();
  const accentId = useId();
  const photoHelpId = useId();
  const photoDisabled = !tpl.supportsPhoto || !hasProfilePhoto;

  return (
    <div className="space-y-6">
      <Group title="Template">
        <label htmlFor={templateSelectId} className="sr-only">
          Template
        </label>
        <select
          id={templateSelectId}
          value={draft.templateId}
          onChange={(e) => update((d) => switchTemplate(d, e.target.value))}
          className={cn(fieldClasses, "appearance-auto border-border")}
        >
          {TEMPLATES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name} ({t.category})
            </option>
          ))}
        </select>
        <p className="mt-2 text-sm text-fg-muted">{tpl.description}</p>
        <p className={cn("mt-2 inline-flex items-center gap-1.5 text-xs font-medium", tpl.atsSafe ? "text-success" : "text-warning")}>
          {tpl.atsSafe ? <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> : <ShieldAlert className="h-3.5 w-3.5" aria-hidden />}
          {LAYOUT_LABELS[tpl.layout]} · {tpl.atsSafe ? "ATS-safe" : "Not ATS-safe: some systems read the two columns out of order"}
        </p>
        <p className="mt-1 text-xs text-fg-subtle">Switching template keeps all your content.</p>
      </Group>

      <Group title="Colour">
        <div role="radiogroup" aria-label="Accent colour" className="flex flex-wrap gap-2">
          {ACCENT_SWATCHES.map((c) => {
            const on = draft.theme.accent.toLowerCase() === c;
            return (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={`Accent ${c}`}
                onClick={() => setTheme({ accent: c })}
                className={cn("inline-flex h-8 w-8 items-center justify-center rounded-full ring-offset-2 ring-offset-surface", on && "ring-2 ring-fg")}
                style={{ backgroundColor: c }}
              >
                {on && <Check className="h-4 w-4 text-white" aria-hidden />}
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex items-center gap-3">
          <input id={accentId} type="color" value={draft.theme.accent} onChange={(e) => setTheme({ accent: e.target.value })} className="h-9 w-12 cursor-pointer rounded-md border border-border bg-surface p-1" />
          <label htmlFor={accentId} className="text-sm text-fg-muted">
            Custom colour <span className="font-mono text-xs">{draft.theme.accent}</span>
          </label>
        </div>
      </Group>

      <Group title="Typography">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={fontId} className="mb-1.5 block text-sm font-medium text-fg">
              Font
            </label>
            <select id={fontId} value={draft.theme.font} onChange={(e) => setTheme({ font: e.target.value as FontFamily })} className={cn(fieldClasses, "appearance-auto border-border")}>
              {FONT_OPTIONS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={sizeId} className="mb-1.5 block text-sm font-medium text-fg">
              Text size <span className="font-normal text-fg-muted">({Math.round(draft.theme.fontScale * 100)}%)</span>
            </label>
            <input
              id={sizeId}
              type="range"
              min={0.85}
              max={1.15}
              step={0.05}
              value={draft.theme.fontScale}
              onChange={(e) => setTheme({ fontScale: Number(e.target.value) })}
              className="mt-2 w-full accent-[var(--accent)]"
            />
          </div>
        </div>
      </Group>

      <Group title="Layout">
        <Segmented<Spacing>
          label="Spacing"
          value={draft.theme.spacing}
          onChange={(spacing) => setTheme({ spacing })}
          options={[
            { value: "compact", label: "Compact" },
            { value: "normal", label: "Normal" },
            { value: "relaxed", label: "Relaxed" },
          ]}
        />
        <Segmented<PageMode>
          label="Pages"
          value={draft.theme.pageMode}
          onChange={(pageMode) => setTheme({ pageMode })}
          options={[
            { value: "one", label: "One page" },
            { value: "multi", label: "Multi-page" },
          ]}
        />
        <Segmented<PaperSize>
          label="Paper"
          value={draft.theme.paperSize}
          onChange={(paperSize) => setTheme({ paperSize })}
          options={[
            { value: "a4", label: "A4" },
            { value: "letter", label: "US Letter" },
          ]}
        />
      </Group>

      <Group title="Photo">
        <label className={cn("flex items-center justify-between gap-3", photoDisabled && "opacity-60")}>
          <span className="text-sm font-medium text-fg">Show my photo</span>
          <input
            type="checkbox"
            role="switch"
            checked={!photoDisabled && draft.photo.show}
            disabled={photoDisabled}
            aria-describedby={photoHelpId}
            onChange={(e) => setPhoto({ show: e.target.checked })}
            className="h-5 w-9 cursor-pointer accent-[var(--accent)] disabled:cursor-not-allowed"
          />
        </label>
        <p id={photoHelpId} className="mt-2 text-sm text-fg-muted">
          {!tpl.supportsPhoto ? (
            <>“{tpl.name}” doesn't use a photo: many applicant tracking systems and recruiters (US, UK, Canada) expect resumes without one. Pick a template like Modern Corporate or International to add it.</>
          ) : !hasProfilePhoto ? (
            <>
              You haven't added a photo yet.{" "}
              <Link to="/profile" className="font-medium text-accent-text underline-offset-2 hover:underline">
                Add a photo in your profile
              </Link>
              .
            </>
          ) : (
            <>Your profile photo is used; change it on your profile page.</>
          )}
        </p>
        {!photoDisabled && draft.photo.show && (
          <div className="mt-3">
            <Segmented<PhotoShape>
              label="Shape"
              value={draft.photo.shape}
              onChange={(shape) => setPhoto({ shape })}
              options={[
                { value: "circle", label: "Circle" },
                { value: "square", label: "Rounded square" },
              ]}
            />
          </div>
        )}
      </Group>
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-card border border-border bg-surface p-4 shadow-card sm:p-5">
      <h3 className="mb-3 text-sm font-semibold text-fg">{title}</h3>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function Segmented<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  const name = useId();
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-fg">{label}</legend>
      <div className="inline-flex rounded-lg border border-border bg-surface-2 p-0.5">
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              "cursor-pointer rounded-md px-3 py-1.5 text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring",
              value === o.value ? "bg-surface font-medium text-fg shadow-sm" : "text-fg-muted hover:text-fg",
            )}
          >
            <input type="radio" className="sr-only" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
