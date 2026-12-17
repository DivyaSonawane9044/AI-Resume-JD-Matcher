import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, CheckCircle2, Copy, FileDown, FileText, Printer, ScanSearch, ScanText, Target } from "lucide-react";
import { Button } from "../components/ui/Button";
import { Badge } from "../components/ui/Badge";
import { EmptyState } from "../components/ui/EmptyState";
import { Skeleton } from "../components/ui/Skeleton";
import { Tabs, type TabItem } from "../components/ui/Tabs";
import { buttonClasses } from "../components/ui/buttonStyles";
import { useMediaQuery } from "../components/layout/useSidebar";
import { ResumeEditor, type Update } from "../components/resume/ResumeEditor";
import { DesignPanel } from "../components/resume/DesignPanel";
import { PrintPortal, ResumePreview } from "../components/resume/ResumePreview";
import { AutosaveIndicator } from "../components/resume/AutosaveIndicator";
import { AiSuggestPanel } from "../components/resume/AiSuggestPanel";
import { AnalyzeDialog, AtsDialog } from "../components/resume/ResumeDialogs";
import { downloadResumeDocx, useDuplicateResume, useResume, useResumeSuggest, useSaveResume } from "../hooks/useResumes";
import { useProfile } from "../hooks/useProfile";
import { useToast } from "../hooks/useToast";
import { ApiError } from "../lib/api";
import { errorMessage } from "../lib/errors";
import { applySuggestion } from "../lib/resume/edit";
import { getTemplate } from "../lib/resume/templates";
import { useAutosave } from "../lib/resume/useAutosave";
import type { Resume, ResumeDraft, SuggestRequest, SuggestTarget } from "../types/resume";

type Panel = "content" | "design" | "preview";

const toDraft = (r: Resume): ResumeDraft => ({
  title: r.title,
  targetRole: r.targetRole,
  versionLabel: r.versionLabel,
  templateId: r.templateId,
  theme: r.theme,
  photo: r.photo,
  sections: r.sections,
});

/** /resumes/:id: editor (content + design) on the left, live A4 preview on the right; tabs on small screens. */
export default function ResumeBuilder() {
  const { id } = useParams();
  const { data, isPending, error, refetch } = useResume(id);

  if (isPending)
    return (
      <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6" aria-busy="true" aria-label="Loading resume">
        <Skeleton className="mb-6 h-12 w-2/3" />
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-16" />
            ))}
          </div>
          <Skeleton className="hidden aspect-[210/297] lg:block" />
        </div>
      </div>
    );

  if (error || !data)
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-14">
        <EmptyState
          title={error instanceof ApiError && error.status === 404 ? "Resume not found" : "Couldn't load this resume"}
          description={error instanceof ApiError && error.status === 404 ? "It may have been deleted." : (errorMessage(error) ?? undefined)}
          action={
            <div className="flex gap-2">
              {!(error instanceof ApiError && error.status === 404) && (
                <Button variant="secondary" onClick={() => void refetch()}>
                  Try again
                </Button>
              )}
              <Link to="/resumes" className={buttonClasses()}>
                All resumes
              </Link>
            </div>
          }
        />
      </div>
    );

  return <Builder key={data.id} resume={data} />;
}

function Builder({ resume }: { resume: Resume }) {
  const [draft, setDraft] = useState<ResumeDraft>(() => toDraft(resume));
  const update: Update = useCallback((fn) => setDraft(fn), []);
  const save = useSaveResume(resume.id);
  const saveDraft = useCallback((d: ResumeDraft) => save.mutateAsync({ ...d, title: d.title.trim() || "Untitled resume" }), [save]);
  const autosave = useAutosave(draft, saveDraft);
  const { data: profileData } = useProfile();
  const photoUrl = profileData?.profile.personal.photo ?? null;
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const tpl = getTemplate(draft.templateId);

  const [panel, setPanel] = useState<Panel>("content");
  const [dialog, setDialog] = useState<null | "ats" | "analyze">(null);
  const [suggestReq, setSuggestReq] = useState<SuggestRequest | null>(null);
  const suggest = useResumeSuggest(resume.id);
  const duplicate = useDuplicateResume();
  const [busy, setBusy] = useState<null | "docx" | "ats">(null);
  const created = (location.state as { created?: string } | null)?.created;
  const [showCreated, setShowCreated] = useState(!!created);

  useEffect(() => {
    if (!showCreated) return;
    const t = window.setTimeout(() => setShowCreated(false), 4000);
    return () => window.clearTimeout(t);
  }, [showCreated]);

  const openSuggest = useCallback(
    async (req: SuggestRequest) => {
      setSuggestReq(req);
      suggest.reset();
      try {
        await autosave.flush(); // the server suggests from the saved resume
      } catch {
        return; // the panel shows the save error through suggest's own retry
      }
      suggest.mutate(req);
    },
    [autosave, suggest],
  );

  // "AI-assisted from profile" lands here with ?assist=summary
  const assisted = useRef(false);
  useEffect(() => {
    const assist = params.get("assist") as SuggestTarget | null;
    if (assist && !assisted.current) {
      assisted.current = true;
      setParams((p) => {
        p.delete("assist");
        return p;
      }, { replace: true, state: location.state });
      const section = draft.sections.find((s) => s.type === assist);
      void openSuggest({ section: assist, sectionId: section?.id });
    }
  }, [params, setParams, openSuggest, draft.sections, location.state]);

  async function withSaved(kind: "docx" | "ats" | null, fn: () => Promise<void> | void) {
    if (kind) setBusy(kind);
    try {
      await autosave.flush();
      await fn();
    } catch (err) {
      toast(errorMessage(err) ?? "Something went wrong.", "error");
    } finally {
      setBusy(null);
    }
  }

  function printPdf() {
    const previous = document.title;
    document.title = draft.title || "Resume"; // the default file name in "Save as PDF"
    const restore = () => {
      document.title = previous;
      window.removeEventListener("afterprint", restore);
    };
    window.addEventListener("afterprint", restore);
    window.print();
    window.setTimeout(restore, 1000);
  }

  const tabs: TabItem<Panel>[] = [
    { id: "content", label: "Content" },
    { id: "design", label: "Design" },
    ...(isDesktop ? [] : [{ id: "preview" as const, label: "Preview" }]),
  ];
  const active: Panel = isDesktop && panel === "preview" ? "content" : panel;

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6">
      <PrintPortal resume={draft} photoUrl={photoUrl} />

      {/* Title bar */}
      <div className="mb-5 flex flex-col gap-3">
        <div className="flex min-w-0 items-start gap-2">
          <Link to="/resumes" aria-label="All resumes" className={buttonClasses({ variant: "ghost", size: "icon", className: "mt-0.5 shrink-0" })}>
            <ArrowLeft className="h-5 w-5" aria-hidden />
          </Link>
          <div className="min-w-0 flex-1">
            <label htmlFor="resume-title" className="sr-only">
              Resume name
            </label>
            <input
              id="resume-title"
              value={draft.title}
              maxLength={120}
              onChange={(e) => {
                const title = e.target.value;
                update((d) => ({ ...d, title }));
              }}
              className="w-full min-w-0 truncate rounded-md bg-transparent px-1 text-xl font-semibold tracking-tight text-fg outline-none hover:bg-surface-2 focus-visible:bg-surface sm:text-2xl"
            />
            <div className="mt-0.5 flex flex-wrap items-center gap-2 px-1">
              <Badge>{draft.versionLabel}</Badge>
              <Badge tone={tpl.atsSafe ? "success" : "warning"}>{tpl.name}</Badge>
              <AutosaveIndicator status={autosave.status} errorMessage={errorMessage(autosave.error)} onRetry={() => void autosave.retry()} celebrate={autosave.savedCount === 1} />
              <AnimatePresence>
                {showCreated && (
                  <motion.span
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.25 }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-success-soft px-2.5 py-1 text-xs font-medium text-success"
                    role="status"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                    {created === "duplicate" ? "New version created" : created === "tailored" ? "Tailored version created" : "Resume created"}
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 sm:pl-12">
          <Button variant="secondary" size="sm" leftIcon={<Printer className="h-4 w-4" aria-hidden />} onClick={printPdf}>
            Download PDF
          </Button>
          <Button
            variant="secondary"
            size="sm"
            loading={busy === "docx"}
            leftIcon={<FileDown className="h-4 w-4" aria-hidden />}
            onClick={() => void withSaved("docx", () => downloadResumeDocx(resume.id, draft.title))}
          >
            Download DOCX
          </Button>
          <Button
            variant="secondary"
            size="sm"
            loading={duplicate.isPending}
            leftIcon={<Copy className="h-4 w-4" aria-hidden />}
            onClick={() =>
              void withSaved(null, async () => {
                const { resume: copy } = await duplicate.mutateAsync(resume.id);
                toast(`Saved as ${copy.versionLabel}`);
                navigate(`/resumes/${copy.id}`, { state: { created: "duplicate" } });
              })
            }
          >
            Duplicate as new version
          </Button>
          <Button variant="secondary" size="sm" loading={busy === "ats"} leftIcon={<ScanText className="h-4 w-4" aria-hidden />} onClick={() => void withSaved("ats", () => setDialog("ats"))}>
            Check ATS
          </Button>
          <Button variant="brand" size="sm" leftIcon={<ScanSearch className="h-4 w-4" aria-hidden />} onClick={() => setDialog("analyze")}>
            Analyze against a job
          </Button>
          <Button variant="brand" size="sm" leftIcon={<Target className="h-4 w-4" aria-hidden />} onClick={() => void withSaved(null, async () => navigate(`/resumes/${resume.id}/tailor`))}>
            Tailor to a job
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="min-w-0">
          <Tabs tabs={tabs} value={active} onChange={setPanel} label="Resume builder" idPrefix="resume-builder" className="mb-4" />
          <div role="tabpanel" id={`resume-builder-panel-${active}`} aria-labelledby={`resume-builder-tab-${active}`}>
            {active === "content" && <ResumeEditor draft={draft} update={update} onSuggest={(req) => void openSuggest(req)} />}
            {active === "design" && <DesignPanel draft={draft} update={update} hasProfilePhoto={!!photoUrl} />}
            {active === "preview" && <ResumePreview resume={draft} photoUrl={photoUrl} />}
          </div>
        </div>
        {isDesktop && (
          <aside aria-label="Live preview" className="min-w-0">
            <div className="sticky top-20">
              <div className="mb-3 flex items-center gap-2 text-sm text-fg-muted">
                <FileText className="h-4 w-4" aria-hidden /> Live preview
              </div>
              <ResumePreview resume={draft} photoUrl={photoUrl} />
            </div>
          </aside>
        )}
      </div>

      {suggestReq && (
        <AiSuggestPanel
          key={JSON.stringify(suggestReq)}
          request={suggestReq}
          data={suggest.data}
          isPending={suggest.isPending || (!suggest.data && !suggest.error && autosave.status !== "error")}
          error={autosave.status === "error" && !suggest.data ? "Your latest changes couldn't be saved. Retry saving, then ask again." : errorMessage(suggest.error)}
          onRetry={() => void openSuggest(suggestReq)}
          onAccept={(s, text) => {
            if (!suggest.data) return;
            update((d) => applySuggestion(d, suggest.data, s, text));
            toast("Added to your resume");
          }}
          onClose={() => {
            setSuggestReq(null);
            suggest.reset();
          }}
        />
      )}
      {dialog === "ats" && <AtsDialog resumeId={resume.id} atsSafeTemplate={tpl.atsSafe} onClose={() => setDialog(null)} />}
      {dialog === "analyze" && <AnalyzeDialog resumeId={resume.id} defaultJobTitle={draft.targetRole} beforeSubmit={autosave.flush} onClose={() => setDialog(null)} />}
    </div>
  );
}
