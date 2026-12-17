import { useState } from "react";
import { Link, useLocation } from "react-router";
import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { NAV, isNavItemActive, type NavGroup } from "../../lib/nav";
import { durations, ease, spring } from "../../lib/motion";
import { cn } from "../../lib/cn";

type Props = {
  /** "sidebar" = solid blue panel with white text; "surface" = normal card colours (mobile drawer). */
  tone?: "sidebar" | "surface";
  /** Icon-only rail: labels become screen-reader text and group headers turn into dividers. */
  rail?: boolean;
  /** Unique per mounted instance, so the sidebar and drawer indicators never share a layoutId. */
  instanceId: string;
  /** Called after a link is followed (the drawer uses it to close). */
  onNavigate?: () => void;
  groups?: NavGroup[];
};

/** The grouped nav list used by both the desktop sidebar and the mobile drawer. */
export function SidebarNav({ rail = false, instanceId, onNavigate, groups = NAV, tone = "surface" }: Props) {
  const onBlue = tone === "sidebar";
  const { pathname, search } = useLocation();
  const [closed, setClosed] = useState<Record<string, boolean>>({});

  return (
    <LayoutGroup id={instanceId}>
      <div className="flex flex-col gap-4">
        {groups.map((group, gi) => {
          const listId = `${instanceId}-group-${group.id}`;
          const open = rail || !closed[group.id];
          return (
            <div key={group.id}>
              {rail ? (
                gi > 0 && <div className={cn("mx-3 mb-3 h-px", onBlue ? "bg-sidebar-border" : "bg-border")} aria-hidden />
              ) : (
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={listId}
                  onClick={() => setClosed((c) => ({ ...c, [group.id]: !c[group.id] }))}
                  className={cn(
                    "flex w-full items-center justify-between rounded-md px-3 py-1 text-xs font-semibold uppercase tracking-wider transition-colors duration-150",
                    onBlue ? "text-sidebar-fg-muted hover:text-sidebar-fg focus-visible:outline-white" : "text-fg-subtle hover:text-fg",
                  )}
                >
                  {group.label}
                  <ChevronDown
                    className={cn("h-3.5 w-3.5 transition-transform duration-200", !open && "-rotate-90")}
                    aria-hidden
                  />
                </button>
              )}
              <AnimatePresence initial={false}>
                {open && (
                  <motion.ul
                    id={listId}
                    aria-label={rail ? group.label : undefined}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1, transition: { duration: durations.base, ease } }}
                    exit={{ height: 0, opacity: 0, transition: { duration: durations.fast, ease } }}
                    className={cn("flex flex-col gap-1 overflow-hidden", !rail && "mt-1")}
                  >
                    {group.items.map((item) => {
                      const active = isNavItemActive(item, pathname, search);
                      const Icon = item.icon;
                      return (
                        <li key={item.to}>
                          <Link
                            to={item.to}
                            aria-current={active ? "page" : undefined}
                            title={rail ? item.label : undefined}
                            onClick={onNavigate}
                            className={cn(
                              "group relative flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors duration-150",
                              rail && "justify-center px-0",
                              onBlue && "focus-visible:outline-white",
                              active
                                ? onBlue
                                  ? "font-semibold text-sidebar-active-fg"
                                  : "text-accent-text"
                                : onBlue
                                  ? "text-sidebar-fg-muted hover:bg-sidebar-hover hover:text-sidebar-fg"
                                  : "text-fg-muted hover:bg-surface-2 hover:text-fg",
                            )}
                          >
                            {active && (
                              <motion.span
                                layoutId="nav-active"
                                transition={spring}
                                className={cn("absolute inset-0 rounded-lg", onBlue ? "bg-sidebar-active shadow-card" : "bg-accent-soft")}
                                aria-hidden
                              >
                                {!onBlue && <span className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-brand-gradient" />}
                              </motion.span>
                            )}
                            <Icon className="relative h-5 w-5 shrink-0" aria-hidden />
                            <span className={cn("relative truncate", rail && "sr-only")}>{item.label}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </motion.ul>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </LayoutGroup>
  );
}
