import { Link } from "react-router";
import { ArrowRight, Sparkles } from "lucide-react";
import { Divya } from "../divya/Divya";
import type { NextAction } from "./nextAction";

/** Gradient banner with the one recommended next step. White text on --gradient-brand is ≥ 4.5:1. */
export function NextActionCard({ action }: { action: NextAction }) {
  return (
    <section
      aria-labelledby="next-action-heading"
      className="relative overflow-hidden rounded-card bg-brand-gradient p-6 text-accent-fg shadow-glow sm:p-7"
      data-action={action.id}
    >
      <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
      <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
        <Divya size={56} decorative mood="encouraging" className="hidden sm:inline-block" />
        <div className="min-w-0 flex-1">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider">
            <Sparkles className="h-3.5 w-3.5" aria-hidden /> Recommended next step
          </p>
          <h2 id="next-action-heading" className="mt-1.5 text-lg font-semibold tracking-tight sm:text-xl">
            {action.title}
          </h2>
          <p className="mt-1 max-w-2xl text-sm">{action.description}</p>
        </div>
        <Link
          to={action.to}
          className="inline-flex h-11 shrink-0 items-center justify-center gap-2 self-start rounded-lg bg-surface px-5 text-sm font-semibold text-accent-text shadow-card transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-accent-fg motion-reduce:hover:translate-y-0 sm:self-center"
        >
          {action.cta} <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    </section>
  );
}
