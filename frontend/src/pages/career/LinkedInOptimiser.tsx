import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { Lightbulb, Sparkles, UserRound } from "lucide-react";
import { Container, PageHeader } from "../../components/layout/PageHeader";
import { Card, CardDescription, CardTitle } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Badge } from "../../components/ui/Badge";
import { FormAlert } from "../../components/ui/Alert";
import { DemoDataBadge } from "../../components/analysis/DemoDataBadge";
import { CopyBlock, CopyButton } from "../../components/career/CopyBlock";
import { TextArea } from "../../components/career/TextArea";
import { ThinkingCard } from "../../components/career/ThinkingCard";
import { useLinkedinOptimiser } from "../../hooks/career/useWriting";
import { errorMessage, fieldErrors } from "../../lib/errors";
import { fadeUp, staggerContainer } from "../../lib/motion";

/** LinkedIn's own limits. */
const HEADLINE_MAX = 220;
const ABOUT_MAX = 2600;
const ABOUT_MIN = 50;

const splitSkills = (s: string) =>
  [...new Set(s.split(/[,\n]/).map((x) => x.trim()).filter(Boolean))].slice(0, 50);

export default function LinkedInOptimiser() {
  const optimise = useLinkedinOptimiser();
  const [headline, setHeadline] = useState("");
  const [about, setAbout] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [skills, setSkills] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const serverErrors = fieldErrors(optimise.error);
  const err = (k: string) => errors[k] || serverErrors[k];

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (targetRole.trim().length < 2) next.targetRole = "Enter the role you're targeting.";
    if (about.trim().length < ABOUT_MIN) next.about = `Paste your current About section (at least ${ABOUT_MIN} characters).`;
    if (headline.length > HEADLINE_MAX) next.headline = `Max ${HEADLINE_MAX} characters.`;
    setErrors(next);
    if (Object.keys(next).length) return;
    optimise.mutate({ headline: headline.trim(), about: about.trim(), targetRole: targetRole.trim(), skills: splitSkills(skills) });
  }

  const data = optimise.data;

  return (
    <Container>
      <PageHeader
        title="LinkedIn optimiser"
        description="Sharper headline options and a rewritten About section for the role you want, using only what's already in your profile."
      />
      <FormAlert message={optimise.isError && !Object.keys(serverErrors).length ? errorMessage(optimise.error) : null} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <form onSubmit={onSubmit} noValidate>
          <Card className="space-y-4">
            <CardTitle>Your profile today</CardTitle>
            <Input
              label="Target role"
              placeholder="e.g. Frontend Engineer"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              maxLength={120}
              error={err("targetRole")}
            />
            <Input
              label="Current headline"
              placeholder="e.g. Software Engineer at BrightCart"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              maxLength={HEADLINE_MAX}
              error={err("headline")}
              hint={`${headline.length} / ${HEADLINE_MAX}`}
            />
            <TextArea
              id="li-about"
              label="About section"
              value={about}
              onChange={setAbout}
              rows={9}
              max={ABOUT_MAX}
              error={err("about")}
              help={`At least ${ABOUT_MIN} characters.`}
            />
            <Input
              label="Skills listed on your profile (optional)"
              placeholder="React, TypeScript, Node.js"
              value={skills}
              onChange={(e) => setSkills(e.target.value)}
              hint="Separate with commas."
              error={err("skills")}
            />
            <Button type="submit" size="lg" loading={optimise.isPending} leftIcon={<Sparkles className="h-4 w-4" aria-hidden />} className="w-full">
              Optimise my profile
            </Button>
          </Card>
        </form>

        <section aria-labelledby="li-result-title" className="min-w-0">
          <h2 id="li-result-title" className="sr-only">
            Suggestions
          </h2>
          {optimise.isPending ? (
            <ThinkingCard title="Polishing your profile" steps={["Reading your profile…", "Writing headline options…", "Rewriting your About section…"]} lines={8} />
          ) : data ? (
            <motion.div variants={staggerContainer()} initial="initial" animate="animate" className="space-y-6">
              <motion.div variants={fadeUp} className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-semibold text-fg">Headline options</h3>
                {data.source === "mock" && <DemoDataBadge reason={data.mockReason} />}
              </motion.div>
              {data.result.headlines.map((h, i) => (
                <motion.div key={i} variants={fadeUp}>
                  <CopyBlock title={`Option ${i + 1}`} text={h} srLabel={`Copy headline option ${i + 1}`} footer={`${h.length} / ${HEADLINE_MAX} characters`} />
                </motion.div>
              ))}

              <motion.div variants={fadeUp}>
                <CopyBlock title="About" text={data.result.about} srLabel="Copy About section" footer={`${data.result.about.length.toLocaleString()} / ${ABOUT_MAX.toLocaleString()} characters`} />
              </motion.div>

              <motion.div variants={fadeUp}>
                <Card>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <CardTitle>Skills to add</CardTitle>
                      <CardDescription>Mentioned in your profile but missing from your skills list.</CardDescription>
                    </div>
                    {data.result.suggestedSkills.length > 0 && (
                      <CopyButton text={data.result.suggestedSkills.join(", ")} srLabel="Copy suggested skills" toastMessage="Skills copied to clipboard" />
                    )}
                  </div>
                  {data.result.suggestedSkills.length ? (
                    <ul className="mt-4 flex flex-wrap gap-2" aria-label="Suggested skills">
                      {data.result.suggestedSkills.map((s) => (
                        <li key={s}>
                          <Badge tone="accent">{s}</Badge>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-4 text-sm text-fg-muted">Nothing to add: your skills list already covers what your profile mentions.</p>
                  )}
                </Card>
              </motion.div>

              {data.result.tips.length > 0 && (
                <motion.div variants={fadeUp}>
                  <Card>
                    <CardTitle>Tips</CardTitle>
                    <ul className="mt-4 space-y-3">
                      {data.result.tips.map((t) => (
                        <li key={t} className="flex gap-2.5 text-sm text-fg">
                          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
                          <span>{t}</span>
                        </li>
                      ))}
                    </ul>
                  </Card>
                </motion.div>
              )}
            </motion.div>
          ) : (
            <Card className="flex flex-col items-center px-6 py-14 text-center">
              <UserRound className="h-8 w-8 text-brand" aria-hidden />
              <p className="mt-4 text-lg font-semibold text-fg">Suggestions will appear here</p>
              <p className="mt-2 max-w-sm text-sm text-fg-muted">
                You'll get three headline options, a rewritten About section within LinkedIn's limits, and skills worth adding.
              </p>
            </Card>
          )}
        </section>
      </div>
    </Container>
  );
}
