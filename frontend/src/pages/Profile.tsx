import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { AnimatePresence, motion } from "framer-motion";
import { FileUp, Printer, RotateCw } from "lucide-react";
import { Container, PageHeader } from "../components/layout/PageHeader";
import { Card } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { buttonClasses } from "../components/ui/buttonStyles";
import { Skeleton } from "../components/ui/Skeleton";
import { EmptyState } from "../components/ui/EmptyState";
import { FormAlert } from "../components/ui/Alert";
import { TabPanel, Tabs } from "../components/ui/Tabs";
import { DocumentsPanel } from "../components/career/DocumentsPanel";
import { ScorecardPanel } from "../components/career/ScorecardPanel";
import { StepForm } from "../components/profile/StepForms";
import { ResumeImport } from "../components/profile/ResumeImport";
import { CompletenessCards } from "../components/profile/CompletenessCards";
import { PrintDialog } from "../components/profile/PrintDialog";
import { ProfileResumes } from "../components/profile/ProfileResumes";
import {
  AwardsCard,
  CertificationsCard,
  EducationCard,
  ExperienceCard,
  JobPreferencesCard,
  PositionsCard,
  ProfileHeaderCard,
  ProjectsCard,
  SkillsCard,
  SocialLinksCard,
} from "../components/profile/ProfileView";
import { useProfile, useUpdateProfile } from "../hooks/useProfile";
import { useToast } from "../hooks/useToast";
import { errorMessage, fieldErrors } from "../lib/errors";
import { durations, ease, fadeUp, staggerContainer } from "../lib/motion";
import { STEPS, draftFromProfile, importPayload, isStepId, mergeSaved, stepPayload, validateStep, type FieldErrors } from "../lib/profile";
import type { Completeness, Profile as ProfileT, ProfileDraft, StepId } from "../types/profile";

type TabId = "profile" | "resumes" | "scorecard" | "documents";
const TABS: { id: TabId; label: string }[] = [
  { id: "profile", label: "Profile" },
  { id: "resumes", label: "Resumes" },
  { id: "scorecard", label: "Scorecard" },
  { id: "documents", label: "Documents" },
];
const isTabId = (v: string | null): v is TabId => TABS.some((t) => t.id === v);

/**
 * Print stylesheet, scoped to this page (it is only in the DOM while the page is mounted).
 * Only #profile-print is printed: nav, sidebar, tabs and every button are hidden.
 */
const PRINT_CSS = `
@media print {
  @page { margin: 14mm; }
  body * { visibility: hidden !important; }
  #profile-print, #profile-print * { visibility: visible !important; }
  #profile-print { position: absolute; left: 0; top: 0; width: 100%; }
  #profile-print button, #profile-print [data-print-hide] { display: none !important; }
  #profile-print a { text-decoration: none; }
}`;

export default function Profile() {
  const { data, isPending, isError, error, refetch, isRefetching } = useProfile();

  if (isPending) return <ProfileSkeleton />;
  if (isError) {
    return (
      <Container>
        <EmptyState
          title="We couldn't load your profile"
          description={errorMessage(error) ?? undefined}
          action={
            <Button onClick={() => refetch()} loading={isRefetching} leftIcon={<RotateCw className="h-4 w-4" aria-hidden />}>
              Try again
            </Button>
          }
        />
      </Container>
    );
  }
  return <ProfilePage key={data.profile.id} profile={data.profile} completeness={data.completeness} />;
}

function ProfilePage({ profile, completeness }: { profile: ProfileT; completeness: Completeness }) {
  const toast = useToast();
  const update = useUpdateProfile();
  const [params, setParams] = useSearchParams();
  const tabParam = params.get("tab");
  const tab: TabId = isTabId(tabParam) ? tabParam : "profile";
  const editParam = params.get("edit");
  const editing: StepId | null = tab === "profile" && isStepId(editParam) ? editParam : null;
  const fieldParam = params.get("field");
  // Used in a CSS selector below, so only accept field paths like "personal.phone".
  const focusField = fieldParam && /^[a-zA-Z.]{1,60}$/.test(fieldParam) ? fieldParam : null;

  const [draft, setDraftState] = useState<ProfileDraft>(() => draftFromProfile(profile));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [importing, setImporting] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);
  const [printSalary, setPrintSalary] = useState(false);
  const [printRequest, setPrintRequest] = useState(0);
  const editorHeadingRef = useRef<HTMLHeadingElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const setDraft = (fn: (d: ProfileDraft) => ProfileDraft) => setDraftState((d) => fn(d));
  const meta = editing ? STEPS.find((s) => s.id === editing)! : null;

  // When the editor opens (or a "+X%" link targets a field), bring that field into view and focus it.
  useEffect(() => {
    if (!editing) return;
    const frame = requestAnimationFrame(() => {
      const anchor = focusField ? document.querySelector<HTMLElement>(`[data-field="${focusField}"]`) : null;
      const target = anchor ?? editorHeadingRef.current;
      target?.scrollIntoView?.({ behavior: "smooth", block: "center" });
      const control = anchor?.querySelector<HTMLElement>("input:not([type=hidden]):not([disabled]), select, textarea, button") ?? target;
      control?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [editing, focusField]);

  // Print after the page has re-rendered with the chosen salary visibility.
  useEffect(() => {
    if (printRequest > 0) window.print();
  }, [printRequest]);

  function setTab(id: TabId) {
    setParams(id === "profile" ? {} : { tab: id }, { replace: true });
  }

  function openEditor(step: StepId, field?: string) {
    // Start from the saved values, so edits abandoned earlier don't come back.
    setDraftState((d) => mergeSaved(d, profile, stepPayload(step, draftFromProfile(profile))));
    setErrors({});
    setImporting(false);
    setParams({ tab: "profile", edit: step, ...(field ? { field } : {}) });
  }

  function closeEditor() {
    setErrors({});
    setParams({}, { replace: true });
  }

  function save() {
    if (!editing) return;
    const clientErrors = validateStep(editing, draft);
    if (Object.keys(clientErrors).length) {
      setErrors(clientErrors);
      requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    const payload = stepPayload(editing, draft);
    update.mutate(payload, {
      onSuccess: ({ profile: saved }) => {
        setDraftState((d) => mergeSaved(d, saved, payload));
        toast(`${meta!.label} saved`);
        closeEditor();
      },
      onError: (err) => setErrors(fieldErrors(err)),
    });
  }

  function applyImport(next: ProfileDraft) {
    const payload = importPayload(next);
    update.mutate(payload, {
      onSuccess: ({ profile: saved }) => {
        setDraftState(mergeSaved(next, saved, payload));
        setImporting(false);
        toast("Resume details added to your profile");
      },
    });
  }

  const serverMessage = update.isError && !Object.keys(fieldErrors(update.error)).length ? errorMessage(update.error) : null;
  const hasSalary =
    profile.professional.currentSalary != null || profile.preferences.salaryMin != null || profile.preferences.salaryMax != null;
  const show = (step: StepId) => editing !== step;

  return (
    <Container>
      <style>{PRINT_CSS}</style>
      <PageHeader
        title="My profile"
        description="This powers job matching, the resume builder and your coach. Keep it up to date."
        actions={
          tab === "profile" ? (
            <div className="flex flex-wrap gap-2 print:hidden">
              {!profile.onboarding.completedAt && (
                <Link to="/onboarding" className={buttonClasses({ variant: "secondary" })}>
                  Continue setup
                </Link>
              )}
              <Button variant="secondary" leftIcon={<FileUp className="h-4 w-4" aria-hidden />} onClick={() => setImporting(true)} disabled={importing}>
                Import resume
              </Button>
              <Button variant="secondary" leftIcon={<Printer className="h-4 w-4" aria-hidden />} onClick={() => setPrintOpen(true)}>
                Download PDF
              </Button>
            </div>
          ) : undefined
        }
      />

      <Tabs tabs={TABS} value={tab} onChange={setTab} label="Profile views" idPrefix="profile-tabs" className="mb-6 print:hidden" />

      <TabPanel idPrefix="profile-tabs" id={tab}>
        {tab === "resumes" ? (
          <ProfileResumes />
        ) : tab === "scorecard" ? (
          <ScorecardPanel />
        ) : tab === "documents" ? (
          <DocumentsPanel />
        ) : (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <motion.div id="profile-print" variants={staggerContainer(0.04)} initial="initial" animate="animate" className="min-w-0 space-y-6">
              <motion.div variants={fadeUp}>
                <ProfileHeaderCard profile={profile} completeness={completeness} onEdit={(s) => openEditor(s)} printSalary={printSalary} />
              </motion.div>

              <AnimatePresence initial={false}>
                {importing && (
                  <motion.div key="import" data-print-hide initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: durations.base, ease }}>
                    <ResumeImport draft={draft} onApply={applyImport} onCancel={() => setImporting(false)} saving={update.isPending} saveError={update.error} />
                  </motion.div>
                )}
                {editing && meta && (
                  <motion.div key={`edit-${editing}`} data-print-hide initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: durations.base, ease }}>
                    <Card className="p-5 sm:p-8">
                      <form
                        ref={formRef}
                        noValidate
                        aria-labelledby="profile-editor-title"
                        onSubmit={(e) => {
                          e.preventDefault();
                          save();
                        }}
                      >
                        <div className="mb-6">
                          <h2 id="profile-editor-title" ref={editorHeadingRef} tabIndex={-1} className="text-lg font-semibold tracking-tight text-fg focus:outline-none">
                            Edit: {meta.title}
                          </h2>
                          <p className="mt-1 text-sm text-fg-muted">{meta.description}</p>
                        </div>
                        <FormAlert message={serverMessage} />
                        <StepForm
                          step={editing}
                          draft={draft}
                          setDraft={setDraft}
                          errors={errors}
                          photo={profile.personal.photo}
                          onImport={editing === "experience" ? () => setImporting(true) : undefined}
                        />
                        <div className="mt-8 flex flex-col-reverse gap-2 border-t border-border pt-6 sm:flex-row sm:justify-end">
                          <Button variant="ghost" onClick={closeEditor} disabled={update.isPending}>
                            Cancel
                          </Button>
                          <Button type="submit" loading={update.isPending}>
                            Save {meta.label.toLowerCase()}
                          </Button>
                        </div>
                      </form>
                    </Card>
                  </motion.div>
                )}
              </AnimatePresence>

              {show("preferences") && (
                <motion.div variants={fadeUp}>
                  <JobPreferencesCard profile={profile} onEdit={openEditor} printSalary={printSalary} />
                </motion.div>
              )}
              {show("experience") && (
                <motion.div variants={fadeUp}>
                  <ExperienceCard profile={profile} onEdit={openEditor} />
                </motion.div>
              )}
              {show("skills") && (
                <motion.div variants={fadeUp}>
                  <SkillsCard profile={profile} onEdit={openEditor} />
                </motion.div>
              )}
              {show("education") && (
                <motion.div variants={fadeUp} className="space-y-6">
                  <EducationCard profile={profile} onEdit={openEditor} />
                  <CertificationsCard profile={profile} onEdit={openEditor} />
                </motion.div>
              )}
              {show("experience") && (
                <motion.div variants={fadeUp} className="space-y-6">
                  <ProjectsCard profile={profile} onEdit={openEditor} />
                  <PositionsCard profile={profile} onEdit={openEditor} />
                  <AwardsCard profile={profile} onEdit={openEditor} />
                </motion.div>
              )}
              {show("personal") && (
                <motion.div variants={fadeUp}>
                  <SocialLinksCard profile={profile} onEdit={openEditor} />
                </motion.div>
              )}
            </motion.div>

            <aside className="space-y-4 print:hidden lg:sticky lg:top-24 lg:self-start" aria-label="Profile completeness">
              <CompletenessCards completeness={completeness} onOpen={(m) => openEditor(m.step, m.field)} />
            </aside>
          </div>
        )}
      </TabPanel>

      {printOpen && (
        <PrintDialog
          hasSalary={hasSalary}
          onClose={() => setPrintOpen(false)}
          onPrint={(include) => {
            setPrintSalary(include);
            setPrintOpen(false);
            setPrintRequest((n) => n + 1);
          }}
        />
      )}
    </Container>
  );
}

function ProfileSkeleton() {
  return (
    <Container>
      <div aria-busy="true" aria-label="Loading your profile" className="space-y-8">
        <div className="space-y-3">
          <Skeleton className="h-9 w-48" />
          <Skeleton className="h-5 w-96 max-w-full" />
        </div>
        <Skeleton className="h-10 w-56" />
        <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
          <div className="space-y-6">
            <Card className="flex items-center gap-5">
              <Skeleton className="h-24 w-24 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-7 w-56" />
                <Skeleton className="h-5 w-72 max-w-full" />
                <Skeleton className="h-4 w-40" />
              </div>
            </Card>
            {[0, 1, 2].map((i) => (
              <Card key={i} className="space-y-3">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-16 w-full" />
              </Card>
            ))}
          </div>
          <div className="space-y-3">
            {[0, 1].map((i) => (
              <Skeleton key={i} className="h-36 w-full rounded-card" />
            ))}
          </div>
        </div>
      </div>
    </Container>
  );
}
