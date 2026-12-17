import { useRef, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { AnimatePresence, motion } from "framer-motion";
import { Copy, FilePlus2, GitBranch, LayoutTemplate, Sparkles, Target, Trash2, Upload, UserRound } from "lucide-react";
import { Divya } from "../components/divya/Divya";
import { Container, PageHeader } from "../components/layout/PageHeader";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { EmptyState } from "../components/ui/EmptyState";
import { Skeleton } from "../components/ui/Skeleton";
import { Tabs } from "../components/ui/Tabs";
import { buttonClasses } from "../components/ui/buttonStyles";
import { ResumeThumbnail } from "../components/resume/ResumePreview";
import { TemplateGallery } from "../components/resume/TemplateGallery";
import { useCreateResume, useDeleteResume, useDuplicateResume, useResumes, type CreateResumeInput } from "../hooks/useResumes";
import { useProfile } from "../hooks/useProfile";
import { useToast } from "../hooks/useToast";
import { errorMessage } from "../lib/errors";
import { getTemplate } from "../lib/resume/templates";
import { cn } from "../lib/cn";
import type { CreatedFrom, ResumeListItem } from "../types/resume";

type Tab = "mine" | "templates";

const ORIGIN: Record<CreatedFrom, string> = {
  blank: "Started blank",
  profile: "From your profile",
  upload: "Imported from a file",
  ai: "AI-assisted",
  copy: "Copy",
  tailored: "Tailored for a job",
};

const scoreTone = (s: number) => (s >= 80 ? "success" : s >= 60 ? "warning" : "danger");
const dateFmt = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" });

/** /resumes (and /resumes/templates): the user's resumes and the template gallery. */
export default function Resumes() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const tab: Tab = pathname.startsWith("/resumes/templates") ? "templates" : "mine";
  const { data, isPending, isError, refetch } = useResumes();
  const { data: profileData } = useProfile();
  const photoUrl = profileData?.profile.personal.photo ?? null;
  const create = useCreateResume();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<string | null>(null);

  function start(input: CreateResumeInput, key: string, assist = false) {
    setPending(key);
    create.mutate(input, {
      onSuccess: ({ resume }) => navigate(`/resumes/${resume.id}${assist ? "?assist=summary" : ""}`, { state: { created: "new" } }),
      onError: (err) => toast(errorMessage(err) ?? "Couldn't create the resume.", "error"),
      onSettled: () => setPending(null),
    });
  }

  return (
    <Container className="max-w-7xl">
      <PageHeader
        title="Resume builder"
        description="Create professional, ATS-friendly resumes from your profile, edit them live and export to PDF or Word."
      />

      <div className="mb-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" role="group" aria-label="Create a resume">
        <CreateCard icon={<UserRound className="h-5 w-5" aria-hidden />} title="From my profile" text="Fills every section with your saved profile." loading={pending === "profile"} disabled={!!pending} onClick={() => start({ mode: "profile" }, "profile")} primary />
        <CreateCard icon={<Sparkles className="h-5 w-5" aria-hidden />} title="AI-assisted" text="From your profile, then AI drafts a summary for you to review." loading={pending === "ai"} disabled={!!pending} onClick={() => start({ mode: "profile" }, "ai", true)} />
        <CreateCard icon={<Upload className="h-5 w-5" aria-hidden />} title="Upload a resume" text="PDF or DOCX, up to 5 MB. We turn it into editable sections." loading={pending === "upload"} disabled={!!pending} onClick={() => fileRef.current?.click()} />
        <CreateCard icon={<FilePlus2 className="h-5 w-5" aria-hidden />} title="Blank" text="Start from an empty, well-structured resume." loading={pending === "blank"} disabled={!!pending} onClick={() => start({ mode: "blank" }, "blank")} />
        <input
          ref={fileRef}
          type="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="sr-only"
          tabIndex={-1}
          aria-label="Upload a resume file"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) start({ mode: "upload", file }, "upload");
          }}
        />
      </div>

      <Tabs<Tab>
        tabs={[
          { id: "mine", label: "My resumes", badge: data?.length ? <Badge className="ml-1">{data.length}</Badge> : undefined },
          { id: "templates", label: "Templates", icon: <LayoutTemplate className="h-4 w-4" aria-hidden /> },
        ]}
        value={tab}
        onChange={(t) => navigate(t === "templates" ? "/resumes/templates" : "/resumes")}
        label="Resumes"
        idPrefix="resumes"
        className="mb-6"
      />

      <div role="tabpanel" id={`resumes-panel-${tab}`} aria-labelledby={`resumes-tab-${tab}`}>
        {tab === "templates" ? (
          <TemplateGallery
            sampleSections={data?.[0]?.sections}
            photoUrl={photoUrl}
            pendingId={pending?.startsWith("tpl:") ? pending.slice(4) : null}
            onPick={(templateId) => start({ mode: "profile", templateId }, `tpl:${templateId}`)}
          />
        ) : isPending ? (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label="Loading resumes">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-96" />
            ))}
          </div>
        ) : isError ? (
          <EmptyState title="Couldn't load your resumes" description="Please check your connection." action={<Button variant="secondary" onClick={() => void refetch()}>Try again</Button>} />
        ) : !data.length ? (
          <EmptyState
            illustration={<Divya mood="idle" size={104} />}
            title="No resumes yet"
            description="Start from your profile in one click, or pick a template you like."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="brand" loading={pending === "profile"} onClick={() => start({ mode: "profile" }, "profile")}>
                  Create from my profile
                </Button>
                <Link to="/resumes/templates" className={buttonClasses({ variant: "secondary" })}>
                  Browse templates
                </Link>
              </div>
            }
          />
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-label="Your resumes">
            <AnimatePresence initial={false}>
              {data.map((r) => (
                <motion.li key={r.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }}>
                  <ResumeCard resume={r} all={data} photoUrl={photoUrl} />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </div>
    </Container>
  );
}

function CreateCard({ icon, title, text, onClick, loading, disabled, primary = false }: { icon: ReactNode; title: string; text: string; onClick: () => void; loading: boolean; disabled: boolean; primary?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-busy={loading || undefined}
      className={cn(
        "group flex items-start gap-3 rounded-card border p-4 text-left shadow-card transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:shadow-pop disabled:pointer-events-none disabled:opacity-60 motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        primary ? "border-transparent bg-brand-gradient text-accent-fg" : "border-border bg-surface",
      )}
    >
      <span className={cn("inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", primary ? "bg-white/15" : "bg-accent-soft text-accent-text", loading && "animate-pulse")}>{icon}</span>
      <span>
        <span className={cn("block font-semibold", primary ? "text-accent-fg" : "text-fg")}>{loading ? "Creating…" : title}</span>
        <span className={cn("mt-0.5 block text-sm", primary ? "text-accent-fg/85" : "text-fg-muted")}>{text}</span>
      </span>
    </button>
  );
}

function ResumeCard({ resume, all, photoUrl }: { resume: ResumeListItem; all: ResumeListItem[]; photoUrl: string | null }) {
  const tpl = getTemplate(resume.templateId);
  const parent = resume.parentId ? all.find((r) => r.id === resume.parentId) : undefined;
  const del = useDeleteResume();
  const dup = useDuplicateResume();
  const toast = useToast();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);

  return (
    <article className="flex h-full flex-col rounded-card border border-border bg-surface p-4 shadow-card">
      <Link to={`/resumes/${resume.id}`} className="flex justify-center rounded-lg bg-surface-2 p-3 transition-colors hover:bg-accent-soft" aria-label={`Open ${resume.title}`}>
        <ResumeThumbnail resume={resume} photoUrl={photoUrl} width={210} />
      </Link>
      <div className="mt-4 flex-1">
        <div className="flex items-start justify-between gap-2">
          <h2 className="min-w-0 font-semibold text-fg">
            <Link to={`/resumes/${resume.id}`} className="line-clamp-2 hover:underline">
              {resume.title}
            </Link>
          </h2>
          <Badge tone={scoreTone(resume.atsScore)} className="shrink-0 tabular-nums" title="ATS readiness of the current version">
            ATS {resume.atsScore}%
          </Badge>
        </div>
        <p className="mt-1 text-sm text-fg-muted">
          {tpl.name} · updated {dateFmt.format(new Date(resume.updatedAt))}
        </p>
        <p className="mt-2 flex items-center gap-1.5 text-xs text-fg-muted">
          <GitBranch className="h-3.5 w-3.5" aria-hidden />
          <span className="font-medium text-fg">{resume.versionLabel}</span>
          {parent ? (
            <>
              · copy of{" "}
              <Link to={`/resumes/${parent.id}`} className="underline-offset-2 hover:underline">
                {parent.title}
              </Link>
            </>
          ) : (
            <>· {ORIGIN[resume.createdFrom]}</>
          )}
          {resume.jobTitle && <> · for {resume.jobTitle}</>}
        </p>
        <div className="mt-3">
          {resume.analyses.length ? (
            <>
              <p className="text-xs font-medium text-fg-muted">Analyses with this resume</p>
              <ul className="mt-1 space-y-1">
                {resume.analyses.slice(0, 3).map((a) => (
                  <li key={a.id}>
                    <Link to={`/analysis/${a.id}`} className="flex items-center justify-between gap-2 rounded-md px-2 py-1 text-sm hover:bg-surface-2">
                      <span className="truncate text-fg">{a.jobTitle || "Untitled role"}</span>
                      <Badge tone={scoreTone(a.score)} className="tabular-nums">
                        {a.score}
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
              {resume.analyses.length > 3 && <p className="mt-1 px-2 text-xs text-fg-subtle">+{resume.analyses.length - 3} more in your history</p>}
            </>
          ) : (
            <p className="text-xs text-fg-subtle">Not analysed against a job yet.</p>
          )}
        </div>
      </div>

      {confirming ? (
        <div role="alertdialog" aria-label={`Delete ${resume.title}?`} className="mt-4 rounded-lg bg-danger-soft p-3 text-sm text-danger">
          <p>Delete “{resume.title}”? This can't be undone. Analyses already run stay in your history.</p>
          <div className="mt-2 flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              variant="danger"
              loading={del.isPending}
              onClick={() =>
                del.mutate(resume.id, {
                  onSuccess: () => toast("Resume deleted"),
                  onError: (err) => toast(errorMessage(err) ?? "Couldn't delete it.", "error"),
                })
              }
            >
              Delete
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex gap-2">
          <Link to={`/resumes/${resume.id}`} className={buttonClasses({ size: "sm", className: "flex-1" })}>
            Open
          </Link>
          <Link
            to={`/resumes/${resume.id}/tailor`}
            className={buttonClasses({ size: "sm", variant: "secondary" })}
            aria-label={`Tailor ${resume.title} to a job`}
            title="Tailor to a job"
          >
            <Target className="h-4 w-4" aria-hidden /> Tailor
          </Link>
          <Button
            size="sm"
            variant="secondary"
            loading={dup.isPending}
            leftIcon={<Copy className="h-4 w-4" aria-hidden />}
            onClick={() =>
              dup.mutate(resume.id, {
                onSuccess: ({ resume: copy }) => navigate(`/resumes/${copy.id}`, { state: { created: "duplicate" } }),
                onError: (err) => toast(errorMessage(err) ?? "Couldn't duplicate it.", "error"),
              })
            }
            aria-label={`Duplicate ${resume.title}`}
          >
            Duplicate
          </Button>
          <Button size="sm" variant="ghost" aria-label={`Delete ${resume.title}`} onClick={() => setConfirming(true)}>
            <Trash2 className="h-4 w-4" aria-hidden />
          </Button>
        </div>
      )}
    </article>
  );
}
