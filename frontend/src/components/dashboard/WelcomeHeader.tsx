import type { ReactNode } from "react";

/** "Hi, {first name}!" + subtitle; the page's single <h1>. */
export function WelcomeHeader({ firstName, actions }: { firstName: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-fg sm:text-3xl">Hi, {firstName}!</h1>
        <p className="mt-1.5 text-fg-muted">
          Your <span className="font-medium text-brand-gradient">AI Career Dashboard</span>
        </p>
      </div>
      {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
    </div>
  );
}
