import { useState } from "react";
import { initials } from "../../lib/jobsFormat";
import { cn } from "../../lib/cn";

/** Company favicon, or the company's initials when there's no logo or it fails to load. */
export function CompanyLogo({ name, logoUrl, size = 44, className }: { name: string; logoUrl: string | null; size?: number; className?: string }) {
  const [failed, setFailed] = useState(false);
  const box = cn("flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-surface-2", className);
  if (!logoUrl || failed) {
    return (
      <div aria-hidden className={cn(box, "text-sm font-semibold text-fg-muted")} style={{ width: size, height: size }}>
        {initials(name)}
      </div>
    );
  }
  return (
    <div aria-hidden className={box} style={{ width: size, height: size }}>
      <img
        src={logoUrl}
        alt=""
        width={size - 12}
        height={size - 12}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="object-contain"
      />
    </div>
  );
}
