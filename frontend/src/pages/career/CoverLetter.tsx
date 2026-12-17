import { useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { AlertTriangle, FileDown, PenLine, RotateCcw, Sparkles } from "lucide-react";
import "./coverLetter.print.css";
import { Container, PageHeader } from "../../components/layout/PageHeader";
import { Card, CardDescription, CardTitle } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { FormAlert } from "../../components/ui/Alert";
import { TabPanel, Tabs } from "../../components/ui/Tabs";
import { DemoDataBadge } from "../../components/analysis/DemoDataBadge";
import { AnalysisPicker } from "../../components/career/AnalysisPicker";
import { ToneSelector } from "../../components/career/ToneSelector";
import { CopyButton } from "../../components/career/CopyBlock";
import { ThinkingCard } from "../../components/career/ThinkingCard";
import { TextArea } from "../../components/career/TextArea";
import { useCoverLetter } from "../../hooks/career/useWriting";
import { errorMessage, fieldErrors } from "../../lib/errors";
import { fadeUp } from "../../lib/motion";
import { letterToText } from "../../lib/career/letter";
import type { CoverLetterLength, CoverLetterTone, Letter, LetterReviewNote } from "../../types/career/writing";

type Source = "analysis" | "paste";

const RESUME_MIN = 200;
const JD_MIN = 80;

const TONES = [
  { value: "formal" as const, label: "Formal" },
  { value: "friendly" as const, label: "Friendly" },
  { value: "enthusiastic" as const, label: "Enthusiastic" },
];
const LENGTHS = [
  { value: "short" as const, label: "Short", description: "~150–200 words" },
  { value: "standard" as const, label: "Standard", description: "~250–350 words" },
];

export default function CoverLetter() {
  const generate = useCoverLetter();
  const [source, setSource] = useState<Source>("analysis");
  const [analysisId, setAnalysisId] = useState("");
  const [resumeText, setResumeText] = useState("");
  const [jd, setJd] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [tone, setTone] = useState<CoverLetterTone>("formal");
  const [length, setLength] = useState<CoverLetterLength>("standard");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [letter, setLetter] = useState<Letter | null>(null);
  const [reviewNotes, setReviewNotes] = useState<LetterReviewNote[]>([]);

  const serverErrors = fieldErrors(generate.error);
  const err = (k: string) => errors[k] ?? serverErrors[k];

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (source === "analysis" && !analysisId) next.analysisId = "Pick one of your analyses, or switch to “Paste resume”.";
    if (source === "paste" && resumeText.trim().length < RESUME_MIN) next.resumeText = `Paste your full resume (at least ${RESUME_MIN} characters).`;
    const jdLen = jd.trim().length;
    if (source === "paste" && jdLen < JD_MIN) next.jobDescription = `Paste the full job description (at least ${JD_MIN} characters).`;
    if (source === "analysis" && jdLen > 0 && jdLen < JD_MIN) next.jobDescription = `At least ${JD_MIN} characters, or leave it empty to use the analysis' job description.`;
    setErrors(next);
    if (Object.keys(next).length) return;

    generate.mutate(
      {
        ...(source === "analysis" ? { analysisId } : { resumeText: resumeText.trim() }),
        ...(jdLen ? { jobDescription: jd.trim() } : {}),
        company: company.trim(),
        role: role.trim(),
        tone,
        length,
      },
      {
        onSuccess: (res) => {
          setLetter(res.result.letter);
          setReviewNotes(res.result.needsReview);
        },
      },
    );
  }

  const data = generate.data;
  const updatePara = (i: number, text: string) => setLetter((l) => (l ? { ...l, paragraphs: l.paragraphs.map((p, j) => (j === i ? text : p)) } : l));
  const updateField = (k: "greeting" | "closing" | "signature", text: string) => setLetter((l) => (l ? { ...l, [k]: text } : l));

  return (
    <Container>
      <PageHeader
        title="Cover letter"
        description="A tailored first draft from your resume and the job description. It only uses facts from your resume, and flags anything you should double-check."
      />
      <FormAlert message={generate.isError && !Object.keys(serverErrors).length ? errorMessage(generate.error) : null} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <form onSubmit={onSubmit} noValidate className="space-y-6">
          <Card>
            <CardTitle>1. Your resume</CardTitle>
            <CardDescription>Reuse a past analysis, or paste your resume text.</CardDescription>
            <Tabs
              className="mt-4"
              idPrefix="cl-source"
              label="Resume source"
              value={source}
              onChange={(v) => {
                setSource(v);
                setErrors({});
              }}
              tabs={[
                { id: "analysis", label: "From an analysis" },
                { id: "paste", label: "Paste resume" },
              ]}
            />
            <TabPanel idPrefix="cl-source" id={source} className="pt-4">
              {source === "analysis" ? (
                <AnalysisPicker value={analysisId} onChange={(v) => { setAnalysisId(v); setErrors((e) => ({ ...e, analysisId: "" })); }} error={err("analysisId") || undefined} />
              ) : (
                <TextArea id="cl-resume" label="Resume text" value={resumeText} onChange={setResumeText} rows={8} max={20_000} error={err("resumeText")} help={`At least ${RESUME_MIN} characters.`} />
              )}
            </TabPanel>
          </Card>

          <Card>
            <CardTitle>2. The job</CardTitle>
            <div className="mt-4 space-y-4">
              <TextArea
                id="cl-jd"
                label={source === "analysis" ? "Job description (optional)" : "Job description"}
                value={jd}
                onChange={setJd}
                rows={6}
                max={12_000}
                error={err("jobDescription")}
                help={source === "analysis" ? "Leave empty to use the one from your analysis." : `At least ${JD_MIN} characters.`}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Company (optional)" value={company} onChange={(e) => setCompany(e.target.value)} maxLength={120} placeholder="e.g. Nimbus Analytics" />
                <Input label="Role (optional)" value={role} onChange={(e) => setRole(e.target.value)} maxLength={120} placeholder="e.g. Frontend Engineer" />
              </div>
            </div>
          </Card>

          <Card className="space-y-5">
            <CardTitle>3. Style</CardTitle>
            <ToneSelector legend="Tone" options={TONES} value={tone} onChange={setTone} />
            <ToneSelector legend="Length" options={LENGTHS} value={length} onChange={setLength} />
          </Card>

          <Button type="submit" size="lg" loading={generate.isPending} leftIcon={<Sparkles className="h-4 w-4" aria-hidden />} className="w-full">
            {letter ? "Write a new draft" : "Write my cover letter"}
          </Button>
        </form>

        <section aria-labelledby="cl-result-title" className="min-w-0">
          <h2 id="cl-result-title" className="sr-only">
            Your cover letter
          </h2>
          {generate.isPending ? (
            <ThinkingCard title="Writing your letter" steps={["Reading your resume…", "Matching it to the job…", "Drafting paragraphs…", "Fact-checking against your resume…"]} lines={9} />
          ) : letter && data ? (
            <motion.div variants={fadeUp} initial="initial" animate="animate" className="space-y-6">
              <Card>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <CardTitle>Your draft</CardTitle>
                    {data.source === "mock" && <DemoDataBadge reason={data.mockReason} />}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <CopyButton text={letterToText(letter)} label="Copy all" srLabel="Copy the whole letter" toastMessage="Letter copied to clipboard" />
                    <Button variant="secondary" size="sm" onClick={() => window.print()} leftIcon={<FileDown className="h-4 w-4" aria-hidden />}>
                      Download PDF
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setLetter(data.result.letter);
                        setReviewNotes(data.result.needsReview);
                      }}
                      leftIcon={<RotateCcw className="h-4 w-4" aria-hidden />}
                    >
                      Reset edits
                    </Button>
                  </div>
                </div>
                <p className="mt-2 flex items-center gap-1.5 text-sm text-fg-muted">
                  <PenLine className="h-4 w-4" aria-hidden /> Edit anything below. Copy and PDF use your edits.
                </p>

                <div className="mt-5 space-y-4">
                  <Input label="Greeting" value={letter.greeting} onChange={(e) => updateField("greeting", e.target.value)} />
                  {letter.paragraphs.map((p, i) => {
                    const notes = reviewNotes.filter((n) => n.paragraph === i);
                    return (
                      <div key={i}>
                        <TextArea id={`cl-p-${i}`} label={`Paragraph ${i + 1}`} value={p} onChange={(t) => updatePara(i, t)} rows={5} max={1500} />
                        {notes.length > 0 && <ReviewBox notes={notes} />}
                      </div>
                    );
                  })}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input label="Closing" value={letter.closing} onChange={(e) => updateField("closing", e.target.value)} />
                    <Input label="Signature" value={letter.signature} onChange={(e) => updateField("signature", e.target.value)} />
                  </div>
                </div>
              </Card>

              {data.result.highlights.length > 0 && (
                <Card>
                  <CardTitle>Resume facts used</CardTitle>
                  <CardDescription>The letter draws on these points from your resume.</CardDescription>
                  <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm text-fg">
                    {data.result.highlights.map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ul>
                </Card>
              )}

            </motion.div>
          ) : (
            <Card className="flex flex-col items-center px-6 py-14 text-center">
              <PenLine className="h-8 w-8 text-brand" aria-hidden />
              <p className="mt-4 text-lg font-semibold text-fg">Your letter will appear here</p>
              <p className="mt-2 max-w-sm text-sm text-fg-muted">
                Every paragraph is editable, and sentences with numbers or skills that aren't in your resume are flagged for you to check.
              </p>
            </Card>
          )}
        </section>
      </div>
      {letter && createPortal(<PrintableLetter letter={letter} />, document.body)}
    </Container>
  );
}

/** Printed by "Download PDF"; hidden on screen (see coverLetter.print.css). */
function PrintableLetter({ letter }: { letter: Letter }) {
  return (
    <article className="cover-letter-print" aria-hidden>
      <p>{letter.greeting}</p>
      {letter.paragraphs.map((p, i) => (
        <p key={i}>{p}</p>
      ))}
      <p className="cover-letter-print__signoff">
        {letter.closing}
        {"\n"}
        {letter.signature}
      </p>
    </article>
  );
}

function ReviewBox({ notes }: { notes: LetterReviewNote[] }) {
  return (
    <div className="mt-2 flex gap-2 rounded-lg bg-warning-soft px-3 py-2.5 text-sm text-warning">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div className="space-y-1.5">
        <p className="font-medium">Check before sending</p>
        {notes.map((n) => (
          <div key={n.sentence}>
            <p className="italic">“{n.sentence}”</p>
            {n.notes.map((t) => (
              <p key={t}>{t}</p>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

