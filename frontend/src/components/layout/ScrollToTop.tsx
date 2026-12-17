import { useEffect, useRef } from "react";
import { useLocation } from "react-router";

/**
 * On client-side navigation: scroll to the top and move keyboard focus to <main>,
 * so screen-reader and keyboard users start at the new page, not the old link.
 */
export function ScrollToTop() {
  const { pathname } = useLocation();
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    window.scrollTo(0, 0);
    document.getElementById("main")?.focus({ preventScroll: true });
  }, [pathname]);

  return null;
}
