import { motion } from "framer-motion";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Logo } from "./Logo";
import { SidebarNav } from "./SidebarNav";
import { DESKTOP_QUERY, useMediaQuery, useSidebarCollapsed } from "./useSidebar";
import { durations, ease } from "../../lib/motion";
import { cn } from "../../lib/cn";
import { SidebarDivyaCard } from "./SidebarDivyaCard";

const SIDEBAR_WIDTH = { expanded: 256, rail: 76 } as const;

/**
 * Tablet / desktop sidebar (hidden below `md`, where the drawer takes over).
 * Tablet (md–lg) is always an icon rail; desktop (lg+) can collapse to the rail, remembered.
 */
export function Sidebar() {
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const [collapsed, setCollapsed] = useSidebarCollapsed();
  const rail = !isDesktop || collapsed;

  return (
    <motion.aside
      aria-label="Sidebar"
      initial={false}
      animate={{ width: rail ? SIDEBAR_WIDTH.rail : SIDEBAR_WIDTH.expanded }}
      transition={{ duration: durations.base, ease }}
      className="sticky top-0 z-30 hidden h-dvh shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-fg md:flex"
      data-rail={rail || undefined}
    >
      <div className={cn("flex h-16 shrink-0 items-center", rail ? "justify-center" : "px-5")}>
        <Logo to="/dashboard" compact={rail} inverse />
      </div>

      <nav aria-label="Primary" className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-4">
        <SidebarNav rail={rail} instanceId="sidebar" tone="sidebar" />
      </nav>

      <SidebarDivyaCard rail={rail} />

      {isDesktop && (
        <div className={cn("shrink-0 border-t border-sidebar-border p-3", rail && "flex justify-center")}>
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            aria-pressed={collapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={cn(
              "flex h-10 items-center gap-3 rounded-lg text-sm font-medium text-sidebar-fg-muted transition-colors duration-150 hover:bg-sidebar-hover hover:text-sidebar-fg focus-visible:outline-white",
              rail ? "w-10 justify-center" : "w-full px-3",
            )}
          >
            {collapsed ? <PanelLeftOpen className="h-5 w-5" aria-hidden /> : <PanelLeftClose className="h-5 w-5" aria-hidden />}
            {!rail && <span>Collapse</span>}
          </button>
        </div>
      )}
    </motion.aside>
  );
}
