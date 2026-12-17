import { Link } from "react-router";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Card, CardTitle } from "../ui/Card";
import { STEPS, fieldEditLink } from "../../lib/profile";
import type { Completeness, MissingItem } from "../../types/profile";

/**
 * Section-wise "what's left": one card per section with missing items, each showing the real
 * "+X%" it adds (the weight from the server's computeCompleteness) and linking to that field's editor.
 */
export function CompletenessCards({ completeness, onOpen }: { completeness: Completeness; onOpen: (item: MissingItem) => void }) {
  if (!completeness.missing.length) {
    return (
      <Card className="flex items-center gap-3 p-5">
        <CheckCircle2 className="h-5 w-5 shrink-0 text-success" aria-hidden />
        <p className="text-sm text-fg">Your profile is 100% complete. Nice work!</p>
      </Card>
    );
  }

  const groups = STEPS.map((s) => ({ step: s, items: completeness.missing.filter((m) => m.step === s.id) })).filter((g) => g.items.length);

  return (
    <section aria-labelledby="completeness-heading" className="space-y-3">
      <div className="flex items-baseline justify-between gap-2 px-1">
        <h2 id="completeness-heading" className="text-sm font-semibold text-fg">
          Boost your profile
        </h2>
        <p className="text-xs text-fg-muted">{completeness.score}% complete</p>
      </div>
      {groups.map(({ step, items }) => {
        const gain = items.reduce((s, m) => s + m.weight, 0);
        return (
          <Card key={step.id} className="p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <CardTitle className="text-sm">{step.label}</CardTitle>
              <span className="text-xs font-medium text-accent-text">up to +{gain}%</span>
            </div>
            <ul className="-mx-1.5 space-y-0.5">
              {items.map((m) => (
                <li key={m.field}>
                  <Link
                    to={fieldEditLink(m.field)}
                    onClick={(e) => {
                      e.preventDefault();
                      onOpen(m);
                    }}
                    className="group flex items-center justify-between gap-2 rounded-lg px-1.5 py-1.5 text-sm text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
                  >
                    <span>{m.label}</span>
                    <span className="flex shrink-0 items-center gap-1">
                      <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs font-semibold tabular-nums text-accent-text">+{m.weight}%</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        );
      })}
    </section>
  );
}
