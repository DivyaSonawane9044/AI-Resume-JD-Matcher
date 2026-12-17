import { useId, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FileUp } from "lucide-react";
import { Input } from "../ui/Input";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { durations, ease } from "../../lib/motion";
import { cn } from "../../lib/cn";
import {
  CURRENCY_OPTIONS,
  EMPLOYMENT_STATUS_OPTIONS,
  INDUSTRY_OPTIONS,
  JOB_SEARCH_STATUS_OPTIONS,
  JOB_TYPE_OPTIONS,
  NOTICE_PERIOD_OPTIONS,
  SKILL_LEVEL_OPTIONS,
  WORK_MODE_OPTIONS,
  hidesCurrentJobFields,
  isEarlyCareer,
  type FieldErrors,
} from "../../lib/profile";
import type { EmploymentStatus, JobSearchStatus, ProfileDraft, SalaryPeriod, SkillLevel, StepId } from "../../types/profile";
import { Checkbox, ChoiceChips, NumberField, SelectField } from "./fields";
import { SkillTagInput, TagInput } from "./TagInput";
import { PhotoUpload } from "./PhotoUpload";
import {
  AchievementsEditor,
  AwardListEditor,
  CertificationListEditor,
  EducationListEditor,
  EntryListEditor,
  LanguageListEditor,
  PositionListEditor,
  ProjectListEditor,
} from "./EntryListEditor";

export type StepFormProps = {
  draft: ProfileDraft;
  setDraft: (update: (d: ProfileDraft) => ProfileDraft) => void;
  errors: FieldErrors;
  /** Saved photo (it has its own endpoint, so it isn't part of the draft). */
  photo: string | null;
  /** Opens the resume import flow. */
  onImport?: () => void;
};

const LOCATION_SUGGESTIONS = ["Remote", "Bengaluru", "Mumbai", "Pune", "Hyderabad", "Delhi NCR", "Chennai", "Kolkata", "Ahmedabad"];

/**
 * Marks the editor for a completeness field (e.g. "personal.phone"), so a "+X%" link can scroll to it
 * and focus its first control. See focusField().
 */
export function FieldAnchor({ field, children, className }: { field: string; children: ReactNode; className?: string }) {
  return (
    <div data-field={field} className={cn("scroll-mt-28", className)}>
      {children}
    </div>
  );
}

function Grid({ children }: { children: ReactNode }) {
  return <div className="grid gap-5 sm:grid-cols-2">{children}</div>;
}

/** Animates fields in and out when they become (ir)relevant. */
function Reveal({ show, children }: { show: boolean; children: ReactNode }) {
  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: durations.base, ease }}
          className="overflow-hidden"
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function ImportCallout({ onImport, compact }: { onImport: () => void; compact?: boolean }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-dashed border-border-strong bg-surface-2/60 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-sm font-medium text-fg">{compact ? "Have a resume? Fill this in for you" : "Import from your resume"}</p>
        <p className="text-sm text-fg-muted">We'll read it and suggest entries. You review everything before it's saved.</p>
      </div>
      <Button variant="secondary" size="sm" leftIcon={<FileUp className="h-4 w-4" aria-hidden />} onClick={onImport} className="shrink-0">
        Import resume
      </Button>
    </div>
  );
}

export function PersonalStep({ draft, setDraft, errors, photo, onImport }: StepFormProps) {
  const p = draft.personal;
  const set = (patch: Partial<ProfileDraft["personal"]>) => setDraft((d) => ({ ...d, personal: { ...d.personal, ...patch } }));
  const link = (key: "linkedinUrl" | "githubUrl" | "portfolioUrl" | "dribbbleUrl" | "behanceUrl" | "otherUrl", label: string, placeholder: string) => (
    <FieldAnchor field={`personal.${key}`}>
      <Input
        label={label}
        type="url"
        placeholder={placeholder}
        value={p[key]}
        onChange={(e) => set({ [key]: e.target.value })}
        error={errors[`personal.${key}`]}
      />
    </FieldAnchor>
  );
  return (
    <div className="space-y-6">
      {onImport && <ImportCallout onImport={onImport} compact />}
      <FieldAnchor field="personal.photo">
        <PhotoUpload photo={photo} name={p.fullName} />
      </FieldAnchor>
      <Grid>
        <FieldAnchor field="personal.fullName">
          <Input label="Full name" autoComplete="name" required value={p.fullName} maxLength={80} onChange={(e) => set({ fullName: e.target.value })} error={errors["personal.fullName"]} />
        </FieldAnchor>
        <Input label="Email" type="email" autoComplete="email" value={p.email} onChange={(e) => set({ email: e.target.value })} error={errors["personal.email"]} />
        <FieldAnchor field="personal.phone">
          <Input
            label="Phone"
            type="tel"
            autoComplete="tel"
            placeholder="+91 98765 43210"
            value={p.phone}
            maxLength={25}
            onChange={(e) => set({ phone: e.target.value })}
            error={errors["personal.phone"]}
          />
        </FieldAnchor>
        <FieldAnchor field="personal.city">
          <Input label="Current city" autoComplete="address-level2" value={p.city} maxLength={120} onChange={(e) => set({ city: e.target.value })} error={errors["personal.city"]} />
        </FieldAnchor>
      </Grid>
      <FieldAnchor field="personal.preferredLocations">
        <TagInput
          label="Preferred job locations"
          value={p.preferredLocations}
          onChange={(preferredLocations) => set({ preferredLocations })}
          suggestions={LOCATION_SUGGESTIONS}
          placeholder="e.g. Pune, Remote"
          error={errors["personal.preferredLocations"]}
        />
      </FieldAnchor>
      <fieldset className="space-y-4">
        <legend className="mb-1 text-sm font-semibold text-fg">Links</legend>
        <Grid>
          {link("linkedinUrl", "LinkedIn", "linkedin.com/in/your-name")}
          {link("githubUrl", "GitHub", "github.com/your-name")}
          {link("portfolioUrl", "Portfolio or website", "https://")}
          {link("dribbbleUrl", "Dribbble", "dribbble.com/your-name")}
          {link("behanceUrl", "Behance", "behance.net/your-name")}
          {link("otherUrl", "Other link", "https://")}
        </Grid>
      </fieldset>
    </div>
  );
}

export function ProfessionalStep({ draft, setDraft, errors }: StepFormProps) {
  const p = draft.professional;
  const currency = draft.preferences.salaryCurrency || "INR";
  const set = (patch: Partial<ProfileDraft["professional"]>) => setDraft((d) => ({ ...d, professional: { ...d.professional, ...patch } }));
  const showJobFields = !hidesCurrentJobFields(p.employmentStatus);
  const industryList = useId();
  const student = p.employmentStatus === "student";

  return (
    <div className="space-y-5">
      <Grid>
        <FieldAnchor field="professional.employmentStatus">
        <SelectField
          label="Employment status"
          value={p.employmentStatus ?? ""}
          placeholder="Choose one"
          options={EMPLOYMENT_STATUS_OPTIONS}
          onChange={(e) => set({ employmentStatus: (e.target.value || null) as EmploymentStatus | null })}
          error={errors["professional.employmentStatus"]}
          hint="We'll skip questions that don't apply to you."
        />
        </FieldAnchor>
        <FieldAnchor field="professional.currentTitle">
        <Input
          label={student ? "What are you studying?" : "Current or most recent title"}
          placeholder={student ? "e.g. B.Tech Computer Science student" : "e.g. Frontend Developer"}
          value={p.currentTitle}
          maxLength={120}
          onChange={(e) => set({ currentTitle: e.target.value })}
          error={errors["professional.currentTitle"]}
        />
        </FieldAnchor>
        <FieldAnchor field="professional.industry">
          <Input
            label="Industry"
            list={industryList}
            value={p.industry}
            maxLength={120}
            onChange={(e) => set({ industry: e.target.value })}
            error={errors["professional.industry"]}
          />
          <datalist id={industryList}>
            {INDUSTRY_OPTIONS.map((i) => (
              <option key={i} value={i} />
            ))}
          </datalist>
        </FieldAnchor>
        <Input
          label="Job category"
          placeholder="e.g. Engineering, Design, Sales"
          value={p.jobCategory}
          maxLength={120}
          onChange={(e) => set({ jobCategory: e.target.value })}
          error={errors["professional.jobCategory"]}
        />
        <FieldAnchor field="professional.totalExperienceYears">
        <NumberField
          label="Total experience (years)"
          value={p.totalExperienceYears}
          step={0.5}
          max={60}
          onChange={(totalExperienceYears) => set({ totalExperienceYears })}
          error={errors["professional.totalExperienceYears"]}
          hint={student ? "Internships count. Enter 0 if none yet." : undefined}
        />
        </FieldAnchor>
        <NumberField
          label={`Expected salary (${currency})`}
          value={p.expectedSalary}
          onChange={(expectedSalary) => set({ expectedSalary })}
          error={errors["professional.expectedSalary"]}
        />
      </Grid>

      <Reveal show={showJobFields}>
        <div data-testid="current-job-fields" className="grid gap-5 pb-1 sm:grid-cols-2">
          <Input
            label="Current company"
            value={p.currentCompany}
            maxLength={120}
            onChange={(e) => set({ currentCompany: e.target.value })}
            error={errors["professional.currentCompany"]}
          />
          <NumberField
            label={`Current salary (${currency})`}
            value={p.currentSalary}
            onChange={(currentSalary) => set({ currentSalary })}
            error={errors["professional.currentSalary"]}
          />
          <SelectField
            label="Notice period"
            value={p.noticePeriod}
            placeholder="Choose one"
            options={NOTICE_PERIOD_OPTIONS.map((v) => ({ value: v, label: v }))}
            onChange={(e) => set({ noticePeriod: e.target.value })}
            error={errors["professional.noticePeriod"]}
          />
        </div>
      </Reveal>

      <ChoiceChips
        legend="Open to"
        options={JOB_TYPE_OPTIONS}
        value={p.employmentTypes}
        onChange={(employmentTypes) => set({ employmentTypes })}
        error={errors["professional.employmentTypes"]}
      />
    </div>
  );
}

export function PreferencesStep({ draft, setDraft, errors }: StepFormProps) {
  const p = draft.preferences;
  const set = (patch: Partial<ProfileDraft["preferences"]>) => setDraft((d) => ({ ...d, preferences: { ...d.preferences, ...patch } }));
  return (
    <div className="space-y-5">
      <FieldAnchor field="preferences.jobSearchStatus">
        <JobSearchStatusPicker value={p.jobSearchStatus} onChange={(jobSearchStatus) => set({ jobSearchStatus })} error={errors["preferences.jobSearchStatus"]} />
      </FieldAnchor>
      <FieldAnchor field="preferences.targetRoles">
        <TagInput
          label="Target roles"
          value={p.targetRoles}
          onChange={(targetRoles) => set({ targetRoles })}
          placeholder="e.g. Frontend Developer"
          error={errors["preferences.targetRoles"]}
          hint="The job titles you want next."
        />
      </FieldAnchor>
      <Grid>
        <TagInput
          label="Preferred industries"
          value={p.preferredIndustries}
          onChange={(preferredIndustries) => set({ preferredIndustries })}
          suggestions={INDUSTRY_OPTIONS}
          error={errors["preferences.preferredIndustries"]}
        />
        <TagInput
          label="Companies you'd love to work at"
          value={p.preferredCompanies}
          onChange={(preferredCompanies) => set({ preferredCompanies })}
          error={errors["preferences.preferredCompanies"]}
        />
      </Grid>
      <FieldAnchor field="preferences.workModes">
        <ChoiceChips legend="Work mode" options={WORK_MODE_OPTIONS} value={p.workModes} onChange={(workModes) => set({ workModes })} error={errors["preferences.workModes"]} />
      </FieldAnchor>
      <FieldAnchor field="preferences.jobTypes">
        <ChoiceChips legend="Job type" options={JOB_TYPE_OPTIONS} value={p.jobTypes} onChange={(jobTypes) => set({ jobTypes })} error={errors["preferences.jobTypes"]} />
      </FieldAnchor>

      <FieldAnchor field="preferences.salary">
        <fieldset className="space-y-3">
          <legend className="mb-1.5 text-sm font-medium text-fg">Expected salary (CTC)</legend>
          <div className="grid gap-4 sm:grid-cols-4">
            <SelectField
              label="Currency"
              value={p.salaryCurrency}
              options={CURRENCY_OPTIONS.map((c) => ({ value: c, label: c }))}
              onChange={(e) => set({ salaryCurrency: e.target.value })}
              error={errors["preferences.salaryCurrency"]}
            />
            <SelectField
              label="Per"
              value={p.salaryPeriod}
              options={[
                { value: "annual", label: "Year" },
                { value: "monthly", label: "Month" },
              ]}
              onChange={(e) => set({ salaryPeriod: e.target.value as SalaryPeriod })}
            />
            <NumberField label="Minimum" value={p.salaryMin} onChange={(salaryMin) => set({ salaryMin })} error={errors["preferences.salaryMin"]} />
            <NumberField label="Maximum" value={p.salaryMax} onChange={(salaryMax) => set({ salaryMax })} error={errors["preferences.salaryMax"]} />
          </div>
        </fieldset>
      </FieldAnchor>
      <Checkbox label="I'm willing to relocate" checked={p.willingToRelocate} onChange={(willingToRelocate) => set({ willingToRelocate })} />
    </div>
  );
}

/** Radio cards: Actively looking / Open to offers / Not looking. */
function JobSearchStatusPicker({ value, onChange, error }: { value: JobSearchStatus | null; onChange: (v: JobSearchStatus) => void; error?: string }) {
  const name = useId();
  return (
    <fieldset aria-describedby={error ? `${name}-error` : undefined}>
      <legend className="mb-1.5 block text-sm font-medium text-fg">Job search status</legend>
      <div className="grid gap-2 sm:grid-cols-3">
        {JOB_SEARCH_STATUS_OPTIONS.map((o) => {
          const on = value === o.value;
          return (
            <label
              key={o.value}
              className={cn(
                "flex cursor-pointer flex-col gap-0.5 rounded-xl border p-3 text-sm transition-colors",
                "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
                on ? "border-accent bg-accent-soft" : "border-border bg-surface hover:border-border-strong",
              )}
            >
              <span className="flex items-center gap-2 font-medium text-fg">
                <input type="radio" name={name} value={o.value} checked={on} onChange={() => onChange(o.value)} className="accent-[var(--accent)]" />
                {o.label}
              </span>
              <span className="pl-5 text-xs text-fg-muted">{o.description}</span>
            </label>
          );
        })}
      </div>
      {error && (
        <p id={`${name}-error`} className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}

export function EducationStep({ draft, setDraft, errors }: StepFormProps) {
  return (
    <div className="space-y-8">
      <FieldAnchor field="education">
      <EducationListEditor
        title="Education"
        prefix="education"
        items={draft.education}
        errors={errors}
        onChange={(education) => setDraft((d) => ({ ...d, education }))}
      />
      </FieldAnchor>
      <FieldAnchor field="certifications">
      <CertificationListEditor
        title="Certifications"
        prefix="certifications"
        items={draft.certifications}
        errors={errors}
        onChange={(certifications) => setDraft((d) => ({ ...d, certifications }))}
      />
      </FieldAnchor>
    </div>
  );
}

export function SkillsStep({ draft, setDraft, errors }: StepFormProps) {
  const skills = draft.skills;
  const setNames = (names: string[]) =>
    setDraft((d) => ({ ...d, skills: names.map((name) => d.skills.find((s) => s.name === name) ?? { name, level: null }) }));
  const setLevel = (name: string, level: SkillLevel | null) =>
    setDraft((d) => ({ ...d, skills: d.skills.map((s) => (s.name === name ? { ...s, level } : s)) }));

  return (
    <div className="space-y-5">
      <FieldAnchor field="skills">
      <SkillTagInput
        label="Skills"
        value={skills.map((s) => s.name)}
        onChange={setNames}
        max={60}
        placeholder="Start typing, e.g. React"
        hint="Pick from the list or type your own and press Enter."
        error={errors.skills}
      />
      </FieldAnchor>
      {skills.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-medium text-fg">
            How strong are you? <span className="font-normal text-fg-muted">(optional)</span>
          </p>
          <ul className="divide-y divide-border rounded-xl border border-border">
            {skills.map((s) => (
              <li key={s.name} className="flex flex-col gap-2 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-sm text-fg">{s.name}</span>
                <select
                  aria-label={`${s.name} level`}
                  value={s.level ?? ""}
                  onChange={(e) => setLevel(s.name, (e.target.value || null) as SkillLevel | null)}
                  className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-sm text-fg focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/20"
                >
                  <option value="">No level</option>
                  {SKILL_LEVEL_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </li>
            ))}
          </ul>
        </div>
      )}
      <FieldAnchor field="languages" className="pt-3">
        <LanguageListEditor
          title="Languages"
          prefix="languages"
          items={draft.languages}
          errors={errors}
          onChange={(languages) => setDraft((d) => ({ ...d, languages }))}
        />
      </FieldAnchor>
    </div>
  );
}

export function ExperienceStep({ draft, setDraft, errors, onImport }: StepFormProps) {
  const early = isEarlyCareer(draft.professional);
  const experience = (
    <EntryListEditor
      key="experience"
      title="Work experience"
      prefix="experience"
      items={draft.experience}
      errors={errors}
      onChange={(experience) => setDraft((d) => ({ ...d, experience }))}
    />
  );
  const internships = (
    <EntryListEditor
      key="internships"
      kind="internship"
      title="Internships"
      prefix="internships"
      items={draft.internships}
      errors={errors}
      onChange={(internships) => setDraft((d) => ({ ...d, internships }))}
    />
  );

  return (
    <div className="space-y-8">
      {onImport && <ImportCallout onImport={onImport} />}
      {early && (
        <p className="flex items-center gap-2 text-sm text-fg-muted">
          <Badge tone="accent">Early career</Badge> Internships first. Add work experience too if you have any.
        </p>
      )}
      <div data-testid="work-history" data-field="experience" className="scroll-mt-28 space-y-8">
        {early ? [internships, experience] : [experience, internships]}
      </div>
      <FieldAnchor field="projects">
        <ProjectListEditor
          title="Projects"
          prefix="projects"
          items={draft.projects}
          errors={errors}
          onChange={(projects) => setDraft((d) => ({ ...d, projects }))}
        />
      </FieldAnchor>
      <FieldAnchor field="positions">
        <PositionListEditor
          title="Positions of responsibility"
          prefix="positions"
          items={draft.positions}
          errors={errors}
          onChange={(positions) => setDraft((d) => ({ ...d, positions }))}
        />
      </FieldAnchor>
      <FieldAnchor field="awards">
        <AwardListEditor title="Awards" prefix="awards" items={draft.awards} errors={errors} onChange={(awards) => setDraft((d) => ({ ...d, awards }))} />
      </FieldAnchor>
      <FieldAnchor field="achievements">
        <AchievementsEditor items={draft.achievements} onChange={(achievements) => setDraft((d) => ({ ...d, achievements }))} />
      </FieldAnchor>
    </div>
  );
}

const FORMS: Record<StepId, (p: StepFormProps) => ReactNode> = {
  personal: PersonalStep,
  professional: ProfessionalStep,
  preferences: PreferencesStep,
  education: EducationStep,
  skills: SkillsStep,
  experience: ExperienceStep,
};

/** The form for one step. Used by the onboarding wizard and the profile page. */
export function StepForm({ step, ...props }: StepFormProps & { step: StepId }) {
  const Form = FORMS[step];
  return <Form {...props} />;
}
