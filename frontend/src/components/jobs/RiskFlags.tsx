import { AlertTriangle, Info } from "lucide-react";
import { Badge } from "../ui/Badge";
import { cn } from "../../lib/cn";
import type { RiskFlag } from "../../types/jobs";

const RISK_LABEL: Record<RiskFlag["code"], string> = {
  application_fee: "Asks for a fee",
  insecure_apply_url: "Apply link isn't secure",
  apply_domain_mismatch: "Apply link on another site",
  implausible_salary: "Unusual salary",
  personal_email: "Personal email address",
  duplicate_listing: "Also listed elsewhere",
  stale_listing: "May be closed",
  expired_listing: "No longer listed",
};

/** Warnings worth a badge on a card: everything above "info". */
const cardWarnings = (flags: RiskFlag[]) => flags.filter((f) => f.severity !== "info");

/** Compact badge for job cards. The evidence is on the detail page. */
export function RiskBadge({ flags }: { flags: RiskFlag[] }) {
  const warnings = cardWarnings(flags);
  if (!warnings.length) return null;
  const high = warnings.some((f) => f.severity === "high" || f.severity === "medium");
  const label = warnings.length === 1 ? RISK_LABEL[warnings[0]!.code] : `${warnings.length} warnings`;
  return (
    <Badge tone={high ? "danger" : "warning"} title={warnings.map((f) => `${RISK_LABEL[f.code]}: ${f.evidence}`).join("\n")}>
      <AlertTriangle className="h-3 w-3" aria-hidden />
      <span>
        <span className="sr-only">Warning: </span>
        {label}
      </span>
    </Badge>
  );
}

const SEVERITY_TONE: Record<RiskFlag["severity"], string> = {
  high: "border-danger/30 bg-danger-soft text-danger",
  medium: "border-danger/20 bg-danger-soft text-danger",
  low: "border-warning/30 bg-warning-soft text-warning",
  info: "border-border bg-surface-2 text-fg-muted",
};

/** Full list with evidence, for the detail page. */
export function RiskFlagList({ flags }: { flags: RiskFlag[] }) {
  if (!flags.length) return null;
  return (
    <ul className="space-y-2" aria-label="Warnings about this listing">
      {flags.map((f) => {
        const Icon = f.severity === "info" ? Info : AlertTriangle;
        return (
          <li key={f.code} className={cn("flex gap-3 rounded-lg border px-3.5 py-3 text-sm", SEVERITY_TONE[f.severity])}>
            <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <div>
              <p className="font-medium">
                {RISK_LABEL[f.code]} <span className="text-xs font-normal opacity-80">({f.severity === "info" ? "note" : `${f.severity} warning`})</span>
              </p>
              <p className="mt-0.5 break-words text-fg-muted">{f.evidence}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
