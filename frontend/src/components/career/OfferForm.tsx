import { useId } from "react";
import { Trash2 } from "lucide-react";
import { Card } from "../ui/Card";
import { Button } from "../ui/Button";
import { Input, fieldClasses } from "../ui/Input";
import { cn } from "../../lib/cn";
import { WORK_MODE_LABELS, type OfferDraft, type OfferErrors, type OfferField } from "../../lib/career/offers";
import type { WorkMode } from "../../types/career/writing";

/** One offer's fields. Money is entered in lakhs per year. */
export function OfferForm({
  index,
  value,
  errors,
  onChange,
  onRemove,
}: {
  index: number;
  value: OfferDraft;
  errors: OfferErrors;
  onChange: (field: OfferField, value: string) => void;
  onRemove?: () => void;
}) {
  const uid = useId();
  const f = (field: OfferField) => `${uid}-${field}`;
  const heading = `Offer ${index + 1}${value.company.trim() ? `: ${value.company.trim()}` : ""}`;
  const money = (field: "ctc" | "fixed" | "variable" | "joiningBonus", label: string, hint?: string) => (
    <Input
      id={f(field)}
      label={label}
      inputMode="decimal"
      placeholder={field === "ctc" ? "e.g. 18.5" : field === "fixed" ? "e.g. 16" : "0"}
      value={value[field]}
      onChange={(e) => onChange(field, e.target.value)}
      error={errors[field]}
      hint={hint}
    />
  );

  return (
    <Card className="relative p-5 sm:p-6">
      {onRemove && (
        <Button
          variant="ghost"
          size="sm"
          onClick={onRemove}
          aria-label={`Remove offer ${index + 1}`}
          leftIcon={<Trash2 className="h-4 w-4" aria-hidden />}
          className="absolute right-3 top-3 sm:right-4 sm:top-4"
        >
          Remove
        </Button>
      )}
      <fieldset>
        {/* legend must be the fieldset's first child to name the group */}
        <legend className={cn("mb-4 block w-full truncate text-base font-semibold leading-9 tracking-tight text-fg", onRemove && "pr-28")}>{heading}</legend>
        <div className="space-y-4">
          <Input id={f("company")} label="Company" value={value.company} onChange={(e) => onChange("company", e.target.value)} error={errors.company} maxLength={120} />
          <Input id={f("role")} label="Role" value={value.role} onChange={(e) => onChange("role", e.target.value)} error={errors.role} maxLength={120} />
          <div className="grid gap-4 sm:grid-cols-2">
            {money("ctc", "CTC (₹ lakh/yr)")}
            {money("fixed", "Fixed (₹ lakh/yr)")}
            {money("variable", "Variable (₹ lakh/yr)", "Optional")}
            {money("joiningBonus", "Joining bonus (₹ lakh)", "Optional")}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input id={f("location")} label="Location" value={value.location} onChange={(e) => onChange("location", e.target.value)} error={errors.location} maxLength={120} />
            <div>
              <label htmlFor={f("workMode")} className="mb-1.5 block text-sm font-medium text-fg">
                Work mode
              </label>
              <select
                id={f("workMode")}
                value={value.workMode}
                onChange={(e) => onChange("workMode", e.target.value as WorkMode)}
                className={cn(fieldClasses, "h-[42px] border-border")}
              >
                {Object.entries(WORK_MODE_LABELS).map(([v, label]) => (
                  <option key={v} value={v}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <details className="group rounded-lg border border-border px-3.5 py-2.5">
            <summary className="cursor-pointer text-sm font-medium text-fg-muted hover:text-fg">More details (optional)</summary>
            <div className="mt-3 space-y-4 pb-1">
              <Input id={f("noticeOrStart")} label="Notice / start date" value={value.noticeOrStart} onChange={(e) => onChange("noticeOrStart", e.target.value)} maxLength={200} />
              {(["growthNotes", "benefits"] as const).map((field) => (
                <div key={field}>
                  <label htmlFor={f(field)} className="mb-1.5 block text-sm font-medium text-fg">
                    {field === "growthNotes" ? "Growth notes" : "Benefits"}
                  </label>
                  <textarea
                    id={f(field)}
                    rows={3}
                    maxLength={1000}
                    value={value[field]}
                    onChange={(e) => onChange(field, e.target.value)}
                    placeholder={field === "growthNotes" ? "Team, learning, promotion path…" : "Insurance, ESOPs, allowances…"}
                    className={cn(fieldClasses, "resize-y border-border")}
                  />
                </div>
              ))}
            </div>
          </details>
        </div>
      </fieldset>
    </Card>
  );
}
