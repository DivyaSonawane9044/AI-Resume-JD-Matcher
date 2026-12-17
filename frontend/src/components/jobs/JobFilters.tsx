import { useId, type ReactNode } from "react";
import { Search } from "lucide-react";
import { fieldClasses } from "../ui/Input";
import { cn } from "../../lib/cn";
import {
  CATEGORY_OPTIONS,
  EMPLOYMENT_OPTIONS,
  EXPERIENCE_OPTIONS,
  POSTED_OPTIONS,
  SOURCE_OPTIONS,
  WORK_MODE_OPTIONS,
  toggleValue,
} from "../../lib/jobsFilters";
import type { FacetBucket, JobFacets, JobFilters as Filters } from "../../types/jobs";

type Props = { filters: Filters; onChange: (next: Filters) => void; facets?: JobFacets };

const countOf = (buckets: FacetBucket[] | undefined, value: string) => buckets?.find((b) => b.value === value)?.count;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="border-t border-border pt-4 first:border-t-0 first:pt-0">
      <legend className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-fg-subtle">{title}</legend>
      {children}
    </fieldset>
  );
}

function CheckRow({ label, checked, onChange, count }: { label: string; checked: boolean; onChange: () => void; count?: number }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-1.5 py-1 text-sm text-fg hover:bg-surface-2">
      <span className="flex items-center gap-2.5">
        <input type="checkbox" checked={checked} onChange={onChange} className="h-4 w-4 rounded border-border-strong accent-[var(--accent)]" />
        {label}
      </span>
      {count !== undefined && <span className="text-xs tabular-nums text-fg-subtle">{count.toLocaleString()}</span>}
    </label>
  );
}

function RadioRow({ name, label, checked, onChange }: { name: string; label: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 rounded-md px-1.5 py-1 text-sm text-fg hover:bg-surface-2">
      <input type="radio" name={name} checked={checked} onChange={onChange} className="h-4 w-4 accent-[var(--accent)]" />
      {label}
    </label>
  );
}

/** Uncontrolled text box that commits on Enter or blur. Re-keyed when the URL value changes. */
function TextFilter({ label, value, placeholder, onCommit, type = "text", icon }: { label: string; value: string; placeholder?: string; onCommit: (v: string) => void; type?: "text" | "number"; icon?: ReactNode }) {
  const id = useId();
  const commit = (v: string) => v.trim() !== value && onCommit(v.trim());
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-fg-muted">
        {label}
      </label>
      <div className="relative">
        {icon}
        <input
          key={value}
          id={id}
          type={type}
          inputMode={type === "number" ? "numeric" : undefined}
          min={type === "number" ? 0 : undefined}
          defaultValue={value}
          placeholder={placeholder}
          onBlur={(e) => commit(e.currentTarget.value)}
          onKeyDown={(e) => e.key === "Enter" && commit(e.currentTarget.value)}
          className={cn(fieldClasses, "border-border py-2", icon ? "pl-9" : undefined)}
        />
      </div>
    </div>
  );
}

const numberOrUndefined = (v: string) => (v === "" || !Number.isFinite(Number(v)) ? undefined : Math.max(0, Number(v)));

/** The whole filter panel: the desktop sidebar and the mobile drawer render the same thing. */
export function JobFilters({ filters, onChange, facets }: Props) {
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });
  const topSkills = facets?.skills.slice(0, 24) ?? [];
  const extraSkills = (filters.skills ?? []).filter((s) => !topSkills.some((b) => b.value.toLowerCase() === s.toLowerCase()));

  return (
    <div className="space-y-4">
      <TextFilter
        label="Keywords"
        value={filters.q ?? ""}
        placeholder="Title, company or skill"
        onCommit={(q) => set({ q: q || undefined })}
        icon={<Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" aria-hidden />}
      />

      <Section title="Work mode">
        {WORK_MODE_OPTIONS.map((o) => (
          <CheckRow
            key={o.value}
            label={o.label}
            checked={filters.workMode?.includes(o.value) ?? false}
            onChange={() => onChange(toggleValue(filters, "workMode", o.value))}
            count={countOf(facets?.workMode, o.value)}
          />
        ))}
      </Section>

      <Section title="Location">
        <div className="space-y-3">
          <div>
            <label htmlFor="jobs-country" className="mb-1 block text-xs font-medium text-fg-muted">
              Country
            </label>
            <select
              id="jobs-country"
              value={filters.country ?? ""}
              onChange={(e) => set({ country: e.target.value || undefined })}
              className={cn(fieldClasses, "border-border py-2")}
            >
              <option value="">Any country</option>
              {filters.country && !facets?.country.some((c) => c.value === filters.country) && <option value={filters.country}>{filters.country}</option>}
              {facets?.country.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.value} ({c.count.toLocaleString()})
                </option>
              ))}
            </select>
          </div>
          <TextFilter label="City" value={filters.city ?? ""} placeholder="e.g. Bengaluru" onCommit={(city) => set({ city: city || undefined })} />
        </div>
      </Section>

      <Section title="Experience">
        <RadioRow name="experience" label="Any" checked={!filters.experience} onChange={() => set({ experience: undefined })} />
        {EXPERIENCE_OPTIONS.map((o) => (
          <RadioRow key={o.value} name="experience" label={o.label} checked={filters.experience === o.value} onChange={() => set({ experience: o.value })} />
        ))}
        <p className="mt-1.5 px-1.5 text-xs text-fg-subtle">Only listings that state the experience they need.</p>
      </Section>

      <Section title="Category">
        {CATEGORY_OPTIONS.map((c) => (
          <CheckRow
            key={c}
            label={c}
            checked={filters.category?.includes(c) ?? false}
            onChange={() => onChange(toggleValue(filters, "category", c))}
            count={countOf(facets?.category, c)}
          />
        ))}
      </Section>

      <Section title="Job type">
        {EMPLOYMENT_OPTIONS.map((o) => (
          <CheckRow
            key={o.value}
            label={o.label}
            checked={filters.employmentType?.includes(o.value) ?? false}
            onChange={() => onChange(toggleValue(filters, "employmentType", o.value))}
            count={countOf(facets?.employmentType, o.value)}
          />
        ))}
      </Section>

      <Section title="Salary (per year)">
        <div className="space-y-3">
          <div>
            <label htmlFor="jobs-currency" className="mb-1 block text-xs font-medium text-fg-muted">
              Currency
            </label>
            <select
              id="jobs-currency"
              value={filters.currency ?? ""}
              onChange={(e) => set({ currency: e.target.value || undefined })}
              className={cn(fieldClasses, "border-border py-2")}
            >
              <option value="">Any currency</option>
              {filters.currency && !facets?.currency.some((c) => c.value === filters.currency) && <option value={filters.currency}>{filters.currency}</option>}
              {facets?.currency.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.value} ({c.count.toLocaleString()})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <TextFilter type="number" label="Min" value={filters.salaryMin?.toString() ?? ""} placeholder="0" onCommit={(v) => set({ salaryMin: numberOrUndefined(v) })} />
            <TextFilter type="number" label="Max" value={filters.salaryMax?.toString() ?? ""} placeholder="Any" onCommit={(v) => set({ salaryMax: numberOrUndefined(v) })} />
          </div>
          <CheckRow label="Salary disclosed only" checked={!!filters.disclosedOnly} onChange={() => set({ disclosedOnly: !filters.disclosedOnly || undefined })} count={facets?.withSalary} />
          <p className="px-1.5 text-xs text-fg-subtle">Amounts are compared in the listing's own currency; we never convert or estimate pay.</p>
        </div>
      </Section>

      <Section title="Posted">
        <RadioRow name="posted" label="Any time" checked={!filters.postedWithin} onChange={() => set({ postedWithin: undefined })} />
        {POSTED_OPTIONS.map((o) => (
          <RadioRow key={o.value} name="posted" label={o.label} checked={filters.postedWithin === o.value} onChange={() => set({ postedWithin: o.value })} />
        ))}
      </Section>

      {(topSkills.length > 0 || extraSkills.length > 0) && (
        <Section title="Skills">
          <div className="flex flex-wrap gap-1.5">
            {[...extraSkills.map((s) => ({ value: s, count: undefined as number | undefined })), ...topSkills].map((b) => {
              const on = filters.skills?.some((s) => s.toLowerCase() === b.value.toLowerCase()) ?? false;
              return (
                <button
                  key={b.value}
                  type="button"
                  aria-pressed={on}
                  onClick={() => onChange(toggleValue(filters, "skills", b.value))}
                  className={cn(
                    "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                    on ? "border-transparent bg-accent text-accent-fg" : "border-border bg-surface text-fg-muted hover:border-border-strong hover:text-fg",
                  )}
                >
                  {b.value}
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-xs text-fg-subtle">Shows jobs that mention any of the selected skills.</p>
        </Section>
      )}

      <Section title="Source">
        {SOURCE_OPTIONS.map((o) => (
          <CheckRow
            key={o.value}
            label={o.label}
            checked={filters.source?.includes(o.value) ?? false}
            onChange={() => onChange(toggleValue(filters, "source", o.value))}
            count={countOf(facets?.source, o.value)}
          />
        ))}
      </Section>
    </div>
  );
}
