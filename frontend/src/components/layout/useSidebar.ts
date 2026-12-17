import { useCallback, useState, useSyncExternalStore } from "react";

export const SIDEBAR_COLLAPSED_KEY = "rmai-sidebar-collapsed";
/** Tailwind's `lg` breakpoint: below it the sidebar is an icon rail (tablet) or a drawer (mobile). */
export const DESKTOP_QUERY = "(min-width: 1024px)";

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "1";
  } catch {
    return false;
  }
}

/** Desktop collapse-to-icons preference, remembered in localStorage. */
export function useSidebarCollapsed() {
  const [collapsed, setCollapsedState] = useState(readCollapsed);
  const setCollapsed = useCallback((next: boolean) => {
    setCollapsedState(next);
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? "1" : "0");
    } catch {
      /* storage unavailable: preference lasts for this visit only */
    }
  }, []);
  return [collapsed, setCollapsed] as const;
}

/** Live `matchMedia` result (false when matchMedia is unavailable). */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia?.(query);
      mql?.addEventListener?.("change", onChange);
      return () => mql?.removeEventListener?.("change", onChange);
    },
    () => window.matchMedia?.(query).matches ?? false,
    () => false,
  );
}
