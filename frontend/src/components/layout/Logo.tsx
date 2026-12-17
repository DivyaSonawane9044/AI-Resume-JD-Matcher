import { Link } from "react-router";
import { cn } from "../../lib/cn";

/** Brand mark: a document with a check, on the blue gradient (or white on the blue sidebar). */
export function LogoMark({ className, inverse = false }: { className?: string; inverse?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px]",
        inverse ? "bg-white/15 ring-1 ring-white/30" : "bg-brand-gradient shadow-glow",
        className,
      )}
    >
      <svg viewBox="0 0 32 32" className="h-full w-full">
        <path d="M10 9h8l4 4v10a1 1 0 0 1-1 1H10a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1z" fill="#fff" opacity=".95" />
        <path d="m12.5 17.5 2.5 2.5 4.5-5" fill="none" stroke="var(--brand-via)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

/** "ResumeMatch AI" logo. `compact` shows only the mark (icon rail); the name stays as the link's accessible name. */
/** `inverse` = white text for the solid blue sidebar. */
export function Logo({
  to = "/",
  compact = false,
  inverse = false,
  className,
}: {
  to?: string;
  compact?: boolean;
  inverse?: boolean;
  className?: string;
}) {
  return (
    <Link
      to={to}
      className={cn("flex items-center gap-2.5 rounded-lg font-semibold tracking-tight", inverse ? "text-sidebar-fg focus-visible:outline-white" : "text-fg", className)}
      aria-label="ResumeMatch AI home"
    >
      <LogoMark inverse={inverse} />
      {!compact && (
        <span className="whitespace-nowrap">
          ResumeMatch <span className={inverse ? "text-sidebar-fg-muted" : "text-brand-gradient"}>AI</span>
        </span>
      )}
    </Link>
  );
}
