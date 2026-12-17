import { useCallback, useRef, useState } from "react";
import { useLocation } from "react-router";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { MobileDrawer } from "./MobileDrawer";
import { AnimatedMain } from "./AnimatedMain";
import { Footer } from "./Footer";
import { PublicLayout } from "./PublicLayout";
import { useMe } from "../../hooks/useAuth";

/**
 * Signed-in frame: sidebar (desktop) / icon rail (tablet) / drawer (phone), glass topbar, page.
 * Pages still guard themselves with <ProtectedRoute>.
 */
export function AuthedLayout() {
  const { pathname } = useLocation();
  // The drawer remembers which page it was opened on, so it also closes on any navigation.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const drawerOpen = openOn === pathname;
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeDrawer = useCallback(() => setOpenOn(null), []);

  return (
    <div className="flex min-h-dvh">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar ref={menuButtonRef} drawerOpen={drawerOpen} onOpenDrawer={() => setOpenOn(pathname)} />
        <AnimatedMain />
        <Footer />
      </div>
      <MobileDrawer open={drawerOpen} onClose={closeDrawer} returnFocusRef={menuButtonRef} />
    </div>
  );
}

/** For routes either audience can reach (404): the sidebar layout when signed in, else the public one. */
export function AutoLayout() {
  const { data: user } = useMe();
  return user ? <AuthedLayout /> : <PublicLayout />;
}
