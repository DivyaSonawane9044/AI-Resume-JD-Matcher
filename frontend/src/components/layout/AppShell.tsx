import { Outlet } from "react-router";
import { ScrollToTop } from "./ScrollToTop";
import { ThemeSync } from "./ThemeSync";
import { ChatWidget } from "../chat/ChatWidget";
import { useMe } from "../../hooks/useAuth";

/**
 * App frame shared by every route: skip link, scroll/focus reset, theme sync, the animated
 * background and the Ask Divya widget. The child layout route (PublicLayout / AuthedLayout)
 * renders the navigation and the animated <main id="main">.
 */
export function AppShell() {
  const { data: user } = useMe();

  return (
    <>
      <div aria-hidden className="bg-animated-gradient" />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:shadow-pop"
      >
        Skip to content
      </a>
      <ScrollToTop />
      <ThemeSync />
      <Outlet />
      {user && <ChatWidget />}
    </>
  );
}
