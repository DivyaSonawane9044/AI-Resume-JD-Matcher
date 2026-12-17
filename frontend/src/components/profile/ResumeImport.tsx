import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Sparkles, TriangleAlert } from "lucide-react";
import { Card, CardDescription, CardTitle } from "../ui/Card";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import { FormAlert } from "../ui/Alert";
import { FileDropzone } from "../analysis/FileDropzone";
import { DemoDataBadge } from "../analysis/DemoDataBadge";
import { useImportResume } from "../../hooks/useProfile";
import { validateResumeFile } from "../../lib/files";
import { errorMessage } from "../../lib/errors";
import { pageTransition } from "../../lib/motion";
import { applySuggestions, defaultAcceptance, type Acceptance, type SuggestionSection } from "../../lib/profile";
import type { ImportResult, ProfileDraft, ProfileSuggestions } from "../../types/profile";
import { Checkbox, NumberField } from "./fields";
import { SkillTagInput } from "./TagInput";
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

type Props = {
  draft: ProfileDraft;
  /** Called with the draft plus the accepted suggestions; the parent saves it. */
  onApply: (next: ProfileDraft) => void;
  onCancel: () => void;
  saving?: boolean;
  saveError?: unknown;
};

const PERSONAL_LABELS: Record<keyof ProfileSuggestions["personal"], string> = {
  fullName: "Full name",
  email: "Email",
  phone: "Phone",
  city: "City",
  linkedinUrl: "LinkedIn",
  githubUrl: "GitHub",
  portfolioUrl: "Portfolio",
  dribbbleUrl: "Dribbble",
  behanceUrl: "Behance",
};
const PROFESSIONAL_LABELS: Record<"currentTitle" | "currentCompany", string> = {
  currentTitle: "Current title",
  currentCompany: "Current company",
};

/** Upload a resume → review every extracted field and section → save only what's ticked. */
export function ResumeImport({ draft, onApply, onCancel, saving, saveError }: Props) {
  const importer = useImportResume();
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [result, setResult] = useState<Pick<ImportResult, "source" | "mockReason"> | null>(null);
  const [s, setS] = useState<ProfileSuggestions | null>(null);
  const [accept, setAccept] = useState<Acceptance | null>(null);

  function run() {
    const problem = file ? validateResumeFile(file) : "Please choose your resume.";
    setFileError(problem);
    if (problem || !file) return;
    importer.mutate(file, {
      onSuccess: (r) => {
        setResult({ source: r.source, mockReason: r.mockReason });
        setS(r.suggestions);
        setAccept(defaultAcceptance(r.suggestions));
      },
    });
  }

  if (!s || !accept) {
    return (
      <Card>
        <CardTitle>Import from your resume</CardTitle>
        <CardDescription>
          We read the text and suggest details for your profile. Nothing is saved until you review it.
        </CardDescription>
        <div className="mt-5 space-y-4">
          <FormAlert message={errorMessage(importer.error)} />
          <FileDropzone
            file={file}
            onChange={(f) => {
              setFile(f);
              setFileError(f ? validateResumeFile(f) : null);
            }}
            error={fileError}
            disabled={importer.isPending}
          />
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={onCancel} disabled={importer.isPending}>
              Cancel
            </Button>
            <Button onClick={run} loading={importer.isPending} leftIcon={<Sparkles className="h-4 w-4" aria-hidden />}>
              {importer.isPending ? "Reading your resume…" : "Read my resume"}
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  const setPersonal = (k: keyof ProfileSuggestions["personal"], v: string) => setS({ ...s, personal: { ...s.personal, [k]: v } });
  const toggle = <G extends "personal" | "professional">(group: G, k: keyof Acceptance[G], on: boolean) =>
    setAccept({ ...accept, [group]: { ...accept[group], [k]: on } });
  const setSection = <K extends SuggestionSection>(k: K, v: ProfileSuggestions[K]) => setS({ ...s, [k]: v });
  const toggleSection = (k: SuggestionSection, on: boolean) => setAccept({ ...accept, sections: { ...accept.sections, [k]: on } });

  const personalKeys = (Object.keys(PERSONAL_LABELS) as (keyof ProfileSuggestions["personal"])[]).filter((k) => s.personal[k]);
  const professionalKeys = (Object.keys(PROFESSIONAL_LABELS) as ("currentTitle" | "currentCompany")[]).filter((k) => s.professional[k]);
  const notFound = [
    ...(Object.keys(PERSONAL_LABELS) as (keyof ProfileSuggestions["personal"])[]).filter((k) => !s.personal[k]).map((k) => PERSONAL_LABELS[k]),
    ...(["experience", "education", "projects", "skills"] as const).filter((k) => !s[k].length).map((k) => k[0]!.toUpperCase() + k.slice(1)),
  ];
  const anything = personalKeys.length + professionalKeys.length > 0 || Object.values(accept.sections).some(Boolean) || s.professional.totalExperienceYears != null;
  const chosen =
    Object.values(accept.personal).filter(Boolean).length + Object.values(accept.professional).filter(Boolean).length + Object.values(accept.sections).filter(Boolean).length;

  return (
    <motion.div variants={pageTransition} initial="initial" animate="animate" className="space-y-5">
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle>Review what we found</CardTitle>
          {result?.source === "mock" && <DemoDataBadge reason={result.mockReason} />}
        </div>
        <div role="note" className="flex gap-2.5 rounded-lg bg-warning-soft px-3.5 py-3 text-sm text-warning">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <p>
            <strong className="font-semibold">AI suggestions, please check.</strong> These were read from your resume automatically and may
            be wrong or incomplete. Untick anything you don't want and edit the rest before saving.
          </p>
        </div>
        {notFound.length > 0 && <p className="text-sm text-fg-muted">Not found in your resume: {notFound.join(", ")}.</p>}
      </Card>

      {!anything && (
        <Card>
          <p className="text-sm text-fg-muted">We couldn't find anything to suggest. You can fill in your profile by hand instead.</p>
        </Card>
      )}

      {(personalKeys.length > 0 || professionalKeys.length > 0 || s.professional.totalExperienceYears != null) && (
        <Card>
          <CardTitle>Details</CardTitle>
          <ul className="mt-4 space-y-4">
            {personalKeys.map((k) => (
              <ReviewRow key={k} label={PERSONAL_LABELS[k]} checked={!!accept.personal[k]} onToggle={(on) => toggle("personal", k, on)}>
                <Input label={PERSONAL_LABELS[k]} value={s.personal[k]} onChange={(e) => setPersonal(k, e.target.value)} disabled={!accept.personal[k]} />
              </ReviewRow>
            ))}
            {professionalKeys.map((k) => (
              <ReviewRow key={k} label={PROFESSIONAL_LABELS[k]} checked={!!accept.professional[k]} onToggle={(on) => toggle("professional", k, on)}>
                <Input
                  label={PROFESSIONAL_LABELS[k]}
                  value={s.professional[k]}
                  onChange={(e) => setS({ ...s, professional: { ...s.professional, [k]: e.target.value } })}
                  disabled={!accept.professional[k]}
                />
              </ReviewRow>
            ))}
            {s.professional.totalExperienceYears != null && (
              <ReviewRow
                label="Years of experience"
                checked={!!accept.professional.totalExperienceYears}
                onToggle={(on) => toggle("professional", "totalExperienceYears", on)}
              >
                <NumberField
                  label="Years of experience"
                  value={s.professional.totalExperienceYears}
                  step={0.5}
                  onChange={(v) => setS({ ...s, professional: { ...s.professional, totalExperienceYears: v } })}
                />
              </ReviewRow>
            )}
          </ul>
        </Card>
      )}

      <ReviewSection title={`Skills (${s.skills.length})`} show={s.skills.length > 0} checked={!!accept.sections.skills} onToggle={(on) => toggleSection("skills", on)}>
        <SkillTagInput label="Skills" value={s.skills} onChange={(v) => setSection("skills", v)} max={60} />
      </ReviewSection>
      <ReviewSection
        title={`Work experience (${s.experience.length})`}
        show={s.experience.length > 0}
        checked={!!accept.sections.experience}
        onToggle={(on) => toggleSection("experience", on)}
      >
        <EntryListEditor title="Roles" prefix="import.experience" items={s.experience} onChange={(v) => setSection("experience", v)} />
      </ReviewSection>
      <ReviewSection
        title={`Internships (${s.internships.length})`}
        show={s.internships.length > 0}
        checked={!!accept.sections.internships}
        onToggle={(on) => toggleSection("internships", on)}
      >
        <EntryListEditor title="Internships" kind="internship" prefix="import.internships" items={s.internships} onChange={(v) => setSection("internships", v)} />
      </ReviewSection>
      <ReviewSection
        title={`Education (${s.education.length})`}
        show={s.education.length > 0}
        checked={!!accept.sections.education}
        onToggle={(on) => toggleSection("education", on)}
      >
        <EducationListEditor title="Education" prefix="import.education" items={s.education} onChange={(v) => setSection("education", v)} />
      </ReviewSection>
      <ReviewSection
        title={`Projects (${s.projects.length})`}
        show={s.projects.length > 0}
        checked={!!accept.sections.projects}
        onToggle={(on) => toggleSection("projects", on)}
      >
        <ProjectListEditor title="Projects" prefix="import.projects" items={s.projects} onChange={(v) => setSection("projects", v)} />
      </ReviewSection>
      <ReviewSection
        title={`Certifications (${s.certifications.length})`}
        show={s.certifications.length > 0}
        checked={!!accept.sections.certifications}
        onToggle={(on) => toggleSection("certifications", on)}
      >
        <CertificationListEditor
          title="Certifications"
          prefix="import.certifications"
          items={s.certifications}
          onChange={(v) => setSection("certifications", v)}
        />
      </ReviewSection>
      <ReviewSection
        title={`Positions of responsibility (${(s.positions ?? []).length})`}
        show={(s.positions ?? []).length > 0}
        checked={!!accept.sections.positions}
        onToggle={(on) => toggleSection("positions", on)}
      >
        <PositionListEditor title="Positions" prefix="import.positions" items={s.positions} onChange={(v) => setSection("positions", v)} />
      </ReviewSection>
      <ReviewSection
        title={`Awards (${(s.awards ?? []).length})`}
        show={(s.awards ?? []).length > 0}
        checked={!!accept.sections.awards}
        onToggle={(on) => toggleSection("awards", on)}
      >
        <AwardListEditor title="Awards" prefix="import.awards" items={s.awards} onChange={(v) => setSection("awards", v)} />
      </ReviewSection>
      <ReviewSection
        title={`Languages (${(s.languages ?? []).length})`}
        show={(s.languages ?? []).length > 0}
        checked={!!accept.sections.languages}
        onToggle={(on) => toggleSection("languages", on)}
      >
        <LanguageListEditor title="Languages" prefix="import.languages" items={s.languages} onChange={(v) => setSection("languages", v)} />
      </ReviewSection>
      <ReviewSection
        title={`Achievements (${s.achievements.length})`}
        show={s.achievements.length > 0}
        checked={!!accept.sections.achievements}
        onToggle={(on) => toggleSection("achievements", on)}
      >
        <AchievementsEditor items={s.achievements} onChange={(v) => setSection("achievements", v)} />
      </ReviewSection>

      <FormAlert message={errorMessage(saveError)} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" onClick={onCancel} disabled={saving}>
          Discard
        </Button>
        <Button onClick={() => onApply(applySuggestions(draft, s, accept))} loading={saving} disabled={!chosen}>
          Save selected ({chosen})
        </Button>
      </div>
    </motion.div>
  );
}

function ReviewRow({ label, checked, onToggle, children }: { label: string; checked: boolean; onToggle: (on: boolean) => void; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onToggle(e.target.checked)}
        aria-label={`Use ${label}`}
        className="mt-9 h-4 w-4 shrink-0 accent-[var(--accent)]"
      />
      <div className="min-w-0 flex-1">{children}</div>
    </li>
  );
}

function ReviewSection({
  title,
  show,
  checked,
  onToggle,
  children,
}: {
  title: string;
  show: boolean;
  checked: boolean;
  onToggle: (on: boolean) => void;
  children: ReactNode;
}) {
  if (!show) return null;
  return (
    <Card>
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-base font-semibold text-fg">{title}</h3>
        <Checkbox label="Add to my profile" checked={checked} onChange={onToggle} />
      </div>
      <AnimatePresence initial={false}>
        {checked && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="pt-4">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}
