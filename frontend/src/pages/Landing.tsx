import { Link } from "react-router";
import { motion } from "framer-motion";
import { ArrowRight, FileCheck2, FileSearch, LineChart, MessageCircle, Sparkles, Target, WandSparkles } from "lucide-react";
import { buttonClasses } from "../components/ui/buttonStyles";
import { DemoButton } from "../components/auth/DemoButton";
import { Badge } from "../components/ui/Badge";
import { Card } from "../components/ui/Card";
import { fadeUp, staggerContainer } from "../lib/motion";
import { useEffect, useState } from "react";
import { Divya } from "../components/divya/Divya";
import { hasBeenGreeted, markGreeted, type DivyaMood } from "../lib/divya";

/** Only features that exist today. */
const features = [
  {
    icon: Target,
    title: "Resume vs job match",
    body: "Upload your resume and paste a job description to get a clear 0–100 match score and the reasons behind it.",
  },
  {
    icon: FileSearch,
    title: "Keyword gaps",
    body: "See which skills and terms from the job description your resume is missing, and which ones it already covers.",
  },
  {
    icon: FileCheck2,
    title: "ATS format check",
    body: "Catch the formatting problems that stop applicant tracking systems reading your resume, with a fix for each one.",
  },
  {
    icon: WandSparkles,
    title: "Bullet rewrites",
    body: "Get stronger, measurable versions of your bullet points tailored to the role, ready to copy.",
  },
  {
    icon: MessageCircle,
    title: "Ask Divya, your AI coach",
    body: "Chat with an assistant that knows your analysis: why the score is what it is and what to fix first.",
  },
  {
    icon: LineChart,
    title: "History & dashboard",
    body: "Every analysis is saved. Track your scores over time and spot the gaps that keep coming up.",
  },
];

export default function Landing() {
  // Divya waves the first time someone visits, then settles into her idle float.
  const [mood] = useState<DivyaMood>(() => (hasBeenGreeted() ? "idle" : "waving"));
  useEffect(markGreeted, []);
  return (
    <>
      <section className="relative overflow-hidden">
        {/* Gradient hero: purple → indigo glows behind the content */}
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div
            className="absolute -left-32 -top-40 h-[520px] w-[520px] rounded-full opacity-25 blur-3xl"
            style={{ background: "radial-gradient(closest-side, var(--brand-from), transparent)" }}
          />
          <div
            className="absolute -right-24 top-10 h-[460px] w-[460px] rounded-full opacity-20 blur-3xl"
            style={{ background: "radial-gradient(closest-side, var(--brand-to), transparent)" }}
          />
        </div>
        <motion.div
          variants={staggerContainer(0.08)}
          initial="initial"
          animate="animate"
          className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-14 sm:px-6 sm:pb-24 sm:pt-20 lg:grid-cols-[1.1fr_0.9fr]"
        >
          <div>
            <motion.div variants={fadeUp}>
              <Badge tone="accent">
                <Sparkles className="h-3.5 w-3.5" aria-hidden /> ResumeMatch AI
              </Badge>
            </motion.div>
            <motion.h1
              variants={fadeUp}
              className="mt-5 text-4xl font-semibold leading-[1.1] tracking-tight text-fg sm:text-5xl"
            >
              Your Career. <span className="text-brand-gradient">Your AI.</span>
              <br className="hidden sm:block" /> Your Next Opportunity.
            </motion.h1>
            <motion.p variants={fadeUp} className="mt-5 max-w-xl text-lg text-fg-muted">
              ResumeMatch AI compares your resume with any job description: a match score, missing keywords, an ATS
              format check and rewritten bullet points in seconds, plus Divya, your AI coach, to explain what to fix.
            </motion.p>
            <motion.div variants={fadeUp} className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/signup" className={buttonClasses({ variant: "brand", size: "lg" })}>
                Get started free <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <DemoButton size="lg" />
            </motion.div>
            <motion.p variants={fadeUp} className="mt-4 text-sm text-fg-muted">
              No credit card. The demo account is preloaded with sample analyses.
            </motion.p>
          </div>

          {/* Hero visual: Divya + a sample result. Her animated states arrive in phase 5. */}
          <motion.div variants={fadeUp} className="relative mx-auto w-full max-w-md">
            <div aria-hidden className="absolute inset-x-6 bottom-0 top-16 rounded-[2.5rem] bg-brand-gradient opacity-90" />
            <div className="relative mx-auto h-[420px] w-[269px] sm:h-[500px] sm:w-[320px]">
              <Divya mood={mood} variant="full" size={320} className="origin-bottom-left max-sm:scale-[0.84]" />
            </div>
            <div className="absolute -bottom-6 left-0 w-[78%] max-w-[300px] sm:-left-8">
              <HeroPreviewCard />
            </div>
          </motion.div>
        </motion.div>
      </section>

      <section aria-labelledby="features-heading" className="border-t border-border bg-surface/60">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <h2 id="features-heading" className="text-2xl font-semibold tracking-tight text-fg sm:text-3xl">
            Everything you need to tailor your resume
          </h2>
          <p className="mt-3 max-w-2xl text-fg-muted">Built around one workflow: match, fix, re-check, and track your progress.</p>
          <motion.ul
            variants={staggerContainer(0.07)}
            initial="initial"
            whileInView="animate"
            viewport={{ once: true, margin: "-80px" }}
            className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
          >
            {features.map(({ icon: Icon, title, body }) => (
              <motion.li key={title} variants={fadeUp}>
                <Card interactive className="h-full">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-brand-gradient text-accent-fg shadow-glow">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <h3 className="mt-4 font-semibold text-fg">{title}</h3>
                  <p className="mt-2 text-sm text-fg-muted">{body}</p>
                </Card>
              </motion.li>
            ))}
          </motion.ul>
        </div>
      </section>
    </>
  );
}

/** Static preview of a result card. Replaced by the real ScoreRing component in phase 3. */
function HeroPreviewCard() {
  const score = 82;
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <Card className="p-4 shadow-pop sm:p-5">
      <div className="flex items-center gap-5">
        <svg viewBox="0 0 120 120" className="h-16 w-16 shrink-0 -rotate-90 sm:h-20 sm:w-20" role="img" aria-label={`Example match score ${score} out of 100`}>
          <circle cx="60" cy="60" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="10" />
          <circle
            cx="60"
            cy="60"
            r={r}
            fill="none"
            stroke="var(--brand)"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - score / 100)}
          />
          <text x="60" y="60" transform="rotate(90 60 60)" textAnchor="middle" dominantBaseline="central" className="fill-fg text-[28px] font-semibold">
            {score}
          </text>
        </svg>
        <div>
          <p className="text-xs text-fg-muted sm:text-sm">Frontend Engineer</p>
          <p className="mt-0.5 font-semibold text-fg">Strong match</p>
        </div>
      </div>
      <div className="mt-4 space-y-2">
        <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">Matched</p>
        <div className="flex flex-wrap gap-2">
          {["React", "TypeScript", "REST APIs"].map((k) => (
            <Badge key={k} tone="success">{k}</Badge>
          ))}
        </div>
        <p className="pt-1 text-xs font-medium uppercase tracking-wide text-fg-muted">Missing</p>
        <div className="flex flex-wrap gap-2">
          {["GraphQL", "Accessibility"].map((k) => (
            <Badge key={k} tone="danger">{k}</Badge>
          ))}
        </div>
      </div>
    </Card>
  );
}
