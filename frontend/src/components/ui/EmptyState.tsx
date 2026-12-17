import type { ReactNode } from "react";

/** Centered placeholder. Phase 5 passes Divya in as `illustration`. */
export function EmptyState({
  illustration,
  title,
  description,
  action,
}: {
  illustration?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-card border border-dashed border-border-strong bg-surface px-6 py-14 text-center">
      {illustration && <div className="mb-5">{illustration}</div>}
      <h2 className="text-lg font-semibold text-fg">{title}</h2>
      {description && <p className="mt-2 max-w-md text-sm text-fg-muted">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
