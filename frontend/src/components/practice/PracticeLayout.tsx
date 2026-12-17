import { Link, Outlet, useLocation } from "react-router";
import { motion } from "framer-motion";
import { PRACTICE_TABS, isPracticeTabActive } from "../../lib/practice";
import { spring } from "../../lib/motion";
import { cn } from "../../lib/cn";

/** Wraps every practice page with one tab strip, so Practice is a single sidebar entry. */
export function PracticeLayout() {
  const { pathname } = useLocation();
  return (
    <>
      <nav aria-label="Practice sections" className="mx-auto w-full max-w-6xl px-4 pt-6 sm:px-6">
        <ul className="flex gap-1 overflow-x-auto border-b border-border">
          {PRACTICE_TABS.map((tab) => {
            const active = isPracticeTabActive(tab, pathname);
            return (
              <li key={tab.to} className="shrink-0">
                <Link
                  to={tab.to}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative inline-flex items-center rounded-t-md px-3.5 pb-3 pt-2 text-sm font-medium transition-colors",
                    active ? "text-fg" : "text-fg-muted hover:text-fg",
                  )}
                >
                  {tab.label}
                  {active && (
                    <motion.span
                      layoutId="practice-tab"
                      transition={spring}
                      className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-brand-gradient"
                      aria-hidden
                    />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <Outlet />
    </>
  );
}
