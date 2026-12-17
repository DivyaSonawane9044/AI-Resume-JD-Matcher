import { useId, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, ExternalLink, Globe, MapPin, NotebookPen } from "lucide-react";
import { Card } from "../ui/Card";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { buttonClasses } from "../ui/buttonStyles";
import { cn } from "../../lib/cn";
import type { ExperienceLevel, Platform, PlatformCategory } from "../../types/network";
import type { BuiltLink } from "./platformLinks";

/** One platform: what it is, how to apply, and a link to ITS OWN search (we never apply for the user). */
export function PlatformCard({
  platform,
  link,
  location,
  categoryLabels,
  experienceLabels,
  onLog,
}: {
  platform: Platform;
  link: BuiltLink;
  /** The location the user typed, to explain when a site's link can't carry it. */
  location: string;
  categoryLabels: Partial<Record<PlatformCategory, string>>;
  experienceLabels: Partial<Record<ExperienceLevel, string>>;
  onLog: (platform: Platform) => void;
}) {
  const [open, setOpen] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const stepsId = useId();
  const p = platform;

  return (
    <Card className="flex h-full flex-col p-5">
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-surface-2">
          {p.logoUrl && !logoFailed ? (
            <img src={p.logoUrl} alt="" width={28} height={28} loading="lazy" className="h-7 w-7 object-contain" onError={() => setLogoFailed(true)} />
          ) : (
            <Globe className="h-5 w-5 text-fg-muted" aria-hidden />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold leading-snug text-fg">{p.name}</h3>
          <p className="truncate text-xs text-fg-subtle">{p.domain}</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {p.categories.map((c) => (
          <Badge key={c} tone="accent">
            {categoryLabels[c] ?? c}
          </Badge>
        ))}
      </div>

      <p className="mt-3 text-sm text-fg-muted">{p.description}</p>

      <dl className="mt-3 space-y-1.5 text-xs text-fg-muted">
        <div className="flex gap-1.5">
          <dt className="sr-only">Experience levels</dt>
          <dd>{p.experienceLevels.map((e) => experienceLabels[e] ?? e).join(" · ")}</dd>
        </div>
        <div className="flex items-start gap-1.5">
          <dt>
            <MapPin className="mt-0.5 h-3.5 w-3.5" aria-hidden />
            <span className="sr-only">Locations</span>
          </dt>
          <dd>{p.locations.join(", ")}</dd>
        </div>
      </dl>

      <div className="mt-3">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={stepsId}
          onClick={() => setOpen((o) => !o)}
          className="inline-flex items-center gap-1 rounded-md text-sm font-medium text-accent-text hover:underline focus:outline-none focus-visible:ring-4 focus-visible:ring-brand/20"
        >
          How to apply
          <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} aria-hidden />
        </button>
        <AnimatePresence initial={false}>
          {open && (
            <motion.ol
              id={stepsId}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="mt-2 list-decimal space-y-1 overflow-hidden pl-5 text-sm text-fg-muted"
            >
              {p.howToApply.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </motion.ol>
          )}
        </AnimatePresence>
      </div>

      <div className="mt-auto pt-4">
        {location.trim() && link.usesRole && !link.usesLocation && (
          <p className="mb-2 text-xs text-fg-subtle">This site's link can't carry a location; choose it on {p.name}.</p>
        )}
        {p.linkCheck.status === "unverified" && (
          <p className="mb-2 text-xs text-fg-subtle" title={p.linkCheck.note}>
            Link pattern not checkable automatically (the site blocks bots).
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <a
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClasses({ variant: "primary", size: "sm", className: "min-w-0 flex-1 whitespace-normal text-center" })}
            data-testid={`search-link-${p.id}`}
          >
            Search jobs on {p.name.replace(/\s*\(.*\)$/, "")}
            <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onLog(p)}
            aria-label={`Log an application made on ${p.name}`}
            title="Log an application you made here"
            leftIcon={<NotebookPen className="h-4 w-4" aria-hidden />}
          >
            Log
          </Button>
        </div>
      </div>
    </Card>
  );
}
