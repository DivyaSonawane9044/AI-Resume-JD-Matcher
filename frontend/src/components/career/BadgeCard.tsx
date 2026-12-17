import { createElement } from "react";
import { Link } from "react-router";
import {
  Award,
  BookOpenCheck,
  Brain,
  CodeXml,
  Compass,
  Files,
  FileStack,
  FileUp,
  Gauge,
  GraduationCap,
  Handshake,
  Kanban,
  Lock,
  MessageCircle,
  MessagesSquare,
  Puzzle,
  ScanSearch,
  Send,
  Star,
  Target,
  ThumbsUp,
  Trophy,
  UserRound,
  UserRoundCheck,
  Users,
  Video,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { cn } from "../../lib/cn";
import { formatDate } from "../../lib/score";
import { TIER_CLASSES, TIER_LABEL } from "../../lib/career/milestones";
import type { Badge } from "../../types/career/milestones";

const ICONS: Record<string, LucideIcon> = {
  "first-analysis": ScanSearch,
  "ats-75": Target,
  "analyses-5": Files,
  "analyses-20": FileStack,
  "profile-50": UserRound,
  "profile-90": UserRoundCheck,
  "first-application": Kanban,
  "applications-10": Send,
  "first-interview": Handshake,
  "first-offer": Trophy,
  "first-mock": MessagesSquare,
  "readiness-75": Gauge,
  "skill-learned": BookOpenCheck,
  "skills-learned-3": GraduationCap,
  "first-quest": Compass,
  "quest-80": Star,
  "quest-all-tracks": Puzzle,
  "first-solve": CodeXml,
  "solved-10": Brain,
  "code-streak-3": Zap,
  "first-post": MessageCircle,
  "helpful-answer": ThumbsUp,
  "mentor-session": Users,
  "video-resume": Video,
  "documents-5": FileUp,
};

/** The badge's icon (looked up from a static map, so no component is created during render). */
function BadgeIcon({ id, className }: { id: string; className?: string }) {
  return createElement(ICONS[id] ?? Award, { className, "aria-hidden": true });
}

export function TierChip({ tier }: { tier: Badge["tier"] }) {
  return (
    <span className={cn("inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide", TIER_CLASSES[tier].chip)}>
      {TIER_LABEL[tier]}
    </span>
  );
}

/** One badge. Earned: icon, tier, date. Locked: how to earn it and a progress bar. */
export function BadgeCard({ badge, isNew = false }: { badge: Badge; isNew?: boolean }) {
  const { current, target } = badge.progress;
  const pct = target ? Math.round((current / target) * 100) : 0;

  return (
    <li
      className={cn(
        "relative flex min-w-0 gap-3 rounded-card border bg-surface p-4 shadow-card",
        badge.earned ? "border-border" : "border-dashed border-border-strong",
        isNew && "ring-2 ring-accent/60",
      )}
    >
      <span
        className={cn(
          "flex h-11 w-11 shrink-0 items-center justify-center rounded-full",
          badge.earned ? TIER_CLASSES[badge.tier].icon : "bg-surface-2 text-fg-subtle",
        )}
        aria-hidden
      >
        {badge.earned ? <BadgeIcon id={badge.id} className="h-5 w-5" /> : <Lock className="h-4.5 w-4.5" />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h3 className="text-sm font-semibold text-fg">{badge.title}</h3>
          <TierChip tier={badge.tier} />
          {isNew && <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-accent-fg">New</span>}
        </div>
        {badge.earned ? (
          <>
            <p className="mt-1 text-sm text-fg-muted">{badge.description}</p>
            <p className="mt-2 text-xs text-fg-subtle">{badge.earnedAt ? `Earned ${formatDate(badge.earnedAt)}` : "Earned"}</p>
          </>
        ) : (
          <>
            <p className="mt-1 text-sm text-fg-muted">{badge.howToEarn}</p>
            {badge.available ? (
              <div className="mt-3">
                <div className="flex items-center justify-between gap-2 text-xs text-fg-muted">
                  <span>Progress</span>
                  <span className="tabular-nums">
                    {current} / {target}
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label={`${badge.title} progress`}
                  aria-valuemin={0}
                  aria-valuemax={target}
                  aria-valuenow={current}
                  aria-valuetext={`${current} of ${target}`}
                  className="mt-1 h-2 w-full overflow-hidden rounded-full bg-surface-2"
                >
                  <div className="h-full rounded-full bg-accent transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${pct}%` }} />
                </div>
                <Link to={badge.link} className="mt-2 inline-block text-xs font-medium text-accent-text underline-offset-4 hover:underline">
                  Work on it<span className="sr-only">: {badge.title}</span>
                </Link>
              </div>
            ) : (
              <p className="mt-2 text-xs text-fg-subtle">This feature isn't available yet.</p>
            )}
          </>
        )}
      </div>
    </li>
  );
}
