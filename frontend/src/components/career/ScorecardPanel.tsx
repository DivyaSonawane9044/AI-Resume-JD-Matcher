import type { ReactNode } from "react";
import { Link } from "react-router";
import { Brain, FileText, MessagesSquare, Swords, UserRound } from "lucide-react";
import { Button } from "../ui/Button";
import { buttonClasses } from "../ui/buttonStyles";
import { Card, CardTitle } from "../ui/Card";
import { EmptyState } from "../ui/EmptyState";
import { Skeleton } from "../ui/Skeleton";
import { useScorecard } from "../../hooks/career/useQuests";
import { TRACKS } from "../../lib/career/quests";
import { formatDate } from "../../lib/score";
import type { Scorecard } from "../../types/career/quests";

function Meter({ label, value, text }: { label: string; value: number; text?: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="min-w-0 truncate text-fg">{label}</span>
        <span className="shrink-0 font-semibold tabular-nums text-fg">{text ?? `${value}%`}</span>
      </div>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        aria-valuetext={text ?? `${value}%`}
        className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-2"
      >
        <div className="h-full rounded-full bg-chart-1" style={{ width: `${Math.max(2, Math.min(100, value))}%` }} />
      </div>
    </div>
  );
}

function Section({ icon, title, children, action }: { icon: ReactNode; title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <Card className="flex min-w-0 flex-col">
      <div className="flex items-center gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-text" aria-hidden>
          {icon}
        </span>
        <CardTitle>{title}</CardTitle>
      </div>
      <div className="mt-4 flex-1">{children}</div>
      {action && <div className="mt-4">{action}</div>}
    </Card>
  );
}

function NotYet({ text, to, cta }: { text: string; to: string; cta: string }) {
  return (
    <div>
      <p className="text-sm text-fg-muted">{text}</p>
      <Link to={to} className={buttonClasses({ variant: "secondary", size: "sm", className: "mt-3" })}>
        {cta}
      </Link>
    </div>
  );
}

function QuestsSection({ quests }: { quests: Scorecard["quests"] }) {
  return (
    <Section
      icon={<Swords className="h-4 w-4" />}
      title="Quests"
      action={
        quests.totalAttempts > 0 ? (
          <Link to="/quests?tab=assessments" className="text-sm font-medium text-accent-text hover:underline">
            See all attempts
          </Link>
        ) : undefined
      }
    >
      <ul className="space-y-4">
        {TRACKS.map((m) => {
          const t = quests.tracks.find((x) => x.track === m.track);
          return (
            <li key={m.track}>
              {t && t.attempts > 0 && t.best != null ? (
                <>
                  <Meter label={m.title} value={t.best} text={`best ${t.best}%`} />
                  <p className="mt-1 text-xs text-fg-muted">
                    Average {t.average}% · {t.attempts} attempt{t.attempts === 1 ? "" : "s"}
                  </p>
                </>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="text-fg">{m.title}</span>
                  <Link to={`/quests?track=${m.track}`} className="font-medium text-accent-text hover:underline">
                    Not taken yet<span className="sr-only">: start {m.title}</span>
                  </Link>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {quests.weakTopics.length > 0 && (
        <p className="mt-4 text-sm text-fg-muted">
          Worth revisiting: <span className="text-fg">{quests.weakTopics.slice(0, 3).map((w) => w.topic).join(", ")}</span>
        </p>
      )}
    </Section>
  );
}

/**
 * The user's scorecard: quests, work style, resume, interview practice and profile, from their own
 * data only. No required props; fetches GET /api/scorecard. Embeddable (e.g. a Profile "Scorecard" tab).
 */
export function ScorecardPanel({ className }: { className?: string } = {}) {
  const { data, isPending, isError, refetch } = useScorecard();

  if (isPending) {
    return (
      <div className={className} aria-busy="true">
        <div className="grid gap-4 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-56" />
          ))}
        </div>
      </div>
    );
  }
  if (isError) {
    return (
      <div className={className}>
        <EmptyState
          title="Couldn't load your scorecard"
          description="Check your connection and try again."
          action={<Button variant="secondary" onClick={() => refetch()}>Try again</Button>}
        />
      </div>
    );
  }

  const { personality, resume, interview, profile } = data;

  return (
    <div className={className}>
      <div className="grid gap-4 md:grid-cols-2">
        <QuestsSection quests={data.quests} />

        <Section icon={<Brain className="h-4 w-4" />} title="Work style">
          {personality ? (
            <div className="space-y-3">
              {personality.dimensions.map((d) => (
                <Meter key={d.dimension} label={d.label} value={d.score} text={String(d.score)} />
              ))}
              <p className="text-xs text-fg-muted">
                Self-reflection from {formatDate(personality.takenAt)}, not a clinical assessment.{" "}
                <Link to="/personality" className="font-medium text-accent-text hover:underline">
                  View details
                </Link>
              </p>
            </div>
          ) : (
            <NotYet text="Not taken yet. 30 quick statements about how you like to work." to="/personality" cta="Take the work-style reflection" />
          )}
        </Section>

        <Section icon={<FileText className="h-4 w-4" />} title="Resume">
          {resume ? (
            <div className="space-y-3">
              <Meter label="Latest job match score" value={resume.matchScore} text={`${resume.matchScore}/100`} />
              <Meter label="ATS format checks" value={resume.atsScore} text={`${resume.atsScore}/100`} />
              <p className="text-xs text-fg-muted">
                {resume.jobTitle || "Latest analysis"} · {formatDate(resume.createdAt)}
                {resume.source === "mock" && " · demo data"} ·{" "}
                <Link to={`/analysis/${resume.analysisId}`} className="font-medium text-accent-text hover:underline">
                  Open analysis
                </Link>
              </p>
            </div>
          ) : (
            <NotYet text="No resume analysis yet." to="/analyze" cta="Check your resume" />
          )}
        </Section>

        <Section icon={<MessagesSquare className="h-4 w-4" />} title="Interview practice">
          {interview ? (
            <div className="space-y-3">
              <Meter label="Latest readiness" value={interview.readiness} text={`${interview.readiness}/100`} />
              <p className="text-xs text-fg-muted">
                Best {interview.best}/100 across {interview.sessions} interview{interview.sessions === 1 ? "" : "s"} ·{" "}
                <Link to={`/interview/${interview.sessionId}`} className="font-medium text-accent-text hover:underline">
                  Open latest
                </Link>
              </p>
            </div>
          ) : (
            <NotYet text="No mock interview answered yet." to="/interview" cta="Practise an interview" />
          )}
        </Section>

        <Section icon={<UserRound className="h-4 w-4" />} title="Profile">
          {profile ? (
            <div className="space-y-3">
              <Meter label="Profile completeness" value={profile.completeness} />
              {profile.nextSteps.length > 0 && (
                <p className="text-xs text-fg-muted">
                  Next: {profile.nextSteps.join(", ")} ·{" "}
                  <Link to="/profile" className="font-medium text-accent-text hover:underline">
                    Edit profile
                  </Link>
                </p>
              )}
            </div>
          ) : (
            <NotYet text="Profile not set up yet." to="/profile" cta="Set up your profile" />
          )}
        </Section>
      </div>
      <p className="mt-4 text-xs text-fg-muted">Based only on your own activity here. It doesn't compare you with other users.</p>
    </div>
  );
}
