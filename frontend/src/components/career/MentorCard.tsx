import { Link } from "react-router";
import { CalendarClock, Languages } from "lucide-react";
import { Badge } from "../ui/Badge";
import { buttonClasses } from "../ui/buttonStyles";
import { formatSlot } from "../../lib/career/mentors";
import type { PublicMentor } from "../../types/career/mentors";

export function MentorCard({ mentor: m }: { mentor: PublicMentor }) {
  const initials = m.displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? "")
    .join("");
  return (
    <article aria-labelledby={`mentor-${m.userId}`} className="flex h-full flex-col rounded-card border border-border bg-surface p-5 shadow-card">
      <div className="flex items-start gap-3">
        <div aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent-soft text-sm font-semibold text-accent-text">
          {initials || "?"}
        </div>
        <div className="min-w-0">
          <h2 id={`mentor-${m.userId}`} className="break-words font-semibold text-fg">
            {m.displayName} {m.isMe && <Badge tone="accent">You</Badge>}
          </h2>
          <p className="break-words text-sm text-fg-muted">{m.headline}</p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {m.expertise.map((e) => (
          <Badge key={e}>{e}</Badge>
        ))}
      </div>
      <dl className="mt-4 space-y-1.5 text-sm text-fg-muted">
        <div className="flex items-start gap-2">
          <dt className="sr-only">Experience</dt>
          <dd>{m.yearsExperience === 0 ? "Early career" : `${m.yearsExperience} ${m.yearsExperience === 1 ? "year" : "years"} experience`}</dd>
        </div>
        <div className="flex items-start gap-2">
          <dt>
            <Languages className="mt-0.5 h-4 w-4" aria-label="Languages" />
          </dt>
          <dd className="break-words">{m.languages.join(", ")}</dd>
        </div>
        {m.nextSlot && (
          <div className="flex items-start gap-2">
            <dt>
              <CalendarClock className="mt-0.5 h-4 w-4" aria-label="Next open slot" />
            </dt>
            <dd>
              Next: <span className="text-fg">{formatSlot(m.nextSlot)}</span> · {m.openSlots.length} open
            </dd>
          </div>
        )}
      </dl>
      <div className="mt-auto pt-5">
        <Link to={`/mentors/${m.userId}`} className={buttonClasses({ variant: "secondary", size: "sm", className: "w-full" })} aria-label={`View ${m.displayName}'s slots`}>
          View slots
        </Link>
      </div>
    </article>
  );
}
