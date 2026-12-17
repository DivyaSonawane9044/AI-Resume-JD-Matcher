import { useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Info, Plus, Scale, Sparkles } from "lucide-react";
import { Container, PageHeader } from "../../components/layout/PageHeader";
import { Card, CardDescription, CardTitle } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { FormAlert } from "../../components/ui/Alert";
import { OfferForm } from "../../components/career/OfferForm";
import { OfferComparisonTable } from "../../components/career/OfferComparisonTable";
import { OfferSummaryCard } from "../../components/career/OfferSummaryCard";
import { ThinkingCard } from "../../components/career/ThinkingCard";
import { useCompareOffers } from "../../hooks/career/useWriting";
import { ApiError } from "../../lib/api";
import { errorMessage } from "../../lib/errors";
import { fadeUp } from "../../lib/motion";
import { cn } from "../../lib/cn";
import {
  API_FIELD_TO_DRAFT,
  MAX_OFFERS,
  MIN_OFFERS,
  SAMPLE_OFFERS,
  emptyOffer,
  toOfferInput,
  validateOfferDraft,
  type OfferDraft,
  type OfferErrors,
  type OfferField,
} from "../../lib/career/offers";

/** API details like "offers.1.fixed" → errors for offer 1's "fixed" field. */
function serverOfferErrors(err: unknown, count: number): OfferErrors[] {
  const out: OfferErrors[] = Array.from({ length: count }, () => ({}));
  if (!(err instanceof ApiError) || err.code !== "VALIDATION_ERROR" || !Array.isArray(err.details)) return out;
  for (const d of err.details as { path: string; message: string }[]) {
    const m = d.path.match(/^offers\.(\d+)\.(\w+)$/);
    const field = m && API_FIELD_TO_DRAFT[m[2]!];
    if (m && field && out[Number(m[1])]) out[Number(m[1])]![field] ??= d.message;
  }
  return out;
}

export default function OfferCompare() {
  const compare = useCompareOffers();
  const [offers, setOffers] = useState<OfferDraft[]>(() => [emptyOffer(), emptyOffer()]);
  const [errors, setErrors] = useState<OfferErrors[]>([{}, {}]);
  const [submitted, setSubmitted] = useState(false);
  // Stable keys so removing the middle offer animates the right card out.
  const [keys, setKeys] = useState<number[]>([0, 1]);
  const [nextKey, setNextKey] = useState(2);

  const serverErrors = serverOfferErrors(compare.error, offers.length);
  const hasServerFieldErrors = serverErrors.some((e) => Object.keys(e).length);

  function update(i: number, field: OfferField, value: string) {
    setOffers((list) => {
      const next = list.map((o, j) => (j === i ? { ...o, [field]: value } : o));
      if (submitted) setErrors(next.map(validateOfferDraft));
      return next;
    });
  }

  function add() {
    if (offers.length >= MAX_OFFERS) return;
    setOffers((l) => [...l, emptyOffer()]);
    setErrors((e) => [...e, {}]);
    setKeys((k) => [...k, nextKey]);
    setNextKey((n) => n + 1);
  }

  function remove(i: number) {
    setOffers((l) => l.filter((_, j) => j !== i));
    setErrors((e) => e.filter((_, j) => j !== i));
    setKeys((k) => k.filter((_, j) => j !== i));
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    const next = offers.map(validateOfferDraft);
    setErrors(next);
    const firstBad = next.findIndex((x) => Object.keys(x).length);
    if (firstBad >= 0) {
      // Move focus to the first invalid field once the errors have rendered.
      window.requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-offer="${firstBad}"] [aria-invalid="true"]`)?.focus());
      return;
    }
    compare.mutate(offers.map(toOfferInput));
  }

  const data = compare.data;
  const gridCols = offers.length === 3 ? "md:grid-cols-2 xl:grid-cols-3" : "md:grid-cols-2";

  return (
    <Container>
      <PageHeader
        title="Compare offers"
        description="Put 2–3 offers side by side. We estimate your monthly take-home pay and first-year cash, then Divya weighs up the trade-offs."
        actions={
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setOffers(SAMPLE_OFFERS.map((o) => ({ ...o })));
              setErrors(SAMPLE_OFFERS.map(() => ({})));
              setKeys(SAMPLE_OFFERS.map((_, i) => nextKey + i));
              setNextKey((n) => n + SAMPLE_OFFERS.length);
            }}
          >
            Use sample offers
          </Button>
        }
      />
      <FormAlert message={compare.isError && !hasServerFieldErrors ? errorMessage(compare.error) : null} />

      <form onSubmit={onSubmit} noValidate>
        <div className={cn("grid gap-6", gridCols)}>
          <AnimatePresence initial={false}>
            {offers.map((o, i) => (
              <motion.div key={keys[i] ?? i} data-offer={i} layout="position" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
                <OfferForm
                  index={i}
                  value={o}
                  errors={{ ...serverErrors[i], ...errors[i] }}
                  onChange={(field, v) => update(i, field, v)}
                  onRemove={offers.length > MIN_OFFERS ? () => remove(i) : undefined}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          <Button variant="secondary" onClick={add} disabled={offers.length >= MAX_OFFERS} leftIcon={<Plus className="h-4 w-4" aria-hidden />}>
            {offers.length >= MAX_OFFERS ? `Up to ${MAX_OFFERS} offers` : "Add another offer"}
          </Button>
          <Button type="submit" size="lg" loading={compare.isPending} leftIcon={<Sparkles className="h-4 w-4" aria-hidden />}>
            Compare offers
          </Button>
        </div>
      </form>

      <section aria-labelledby="offer-results-title" className="mt-10">
        <h2 id="offer-results-title" className="sr-only">
          Comparison
        </h2>
        {compare.isPending ? (
          <ThinkingCard title="Comparing your offers" steps={["Estimating take-home pay…", "Lining up the numbers…", "Weighing the trade-offs…"]} lines={6} />
        ) : data ? (
          <motion.div variants={fadeUp} initial="initial" animate="animate" className="space-y-6">
            <Card>
              <div className="flex items-start gap-3">
                <Scale className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden />
                <div>
                  <CardTitle>The numbers</CardTitle>
                  <CardDescription>Calculated by the app, not the AI. The best value in each row is marked with a trophy and “Best”.</CardDescription>
                </div>
              </div>
              <div className="mt-5">
                <OfferComparisonTable companies={data.result.numbers.map((n) => n.company)} rows={data.result.rows} />
              </div>
              <p className="mt-4 flex gap-2 rounded-lg bg-surface-2 px-3.5 py-3 text-sm text-fg-muted">
                <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span>{data.result.disclaimer}</span>
              </p>
            </Card>
            <OfferSummaryCard summary={data.result.summary} mockReason={data.source === "mock" ? data.mockReason : undefined} />
          </motion.div>
        ) : null}
      </section>
    </Container>
  );
}
