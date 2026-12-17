import { forwardRef } from "react";
import { useLocation } from "react-router";
import { Menu } from "lucide-react";
import { ThemeToggle } from "./ThemeToggle";
import { UserMenu } from "./UserMenu";
import { LogoMark } from "./Logo";
import { pageTitleFor } from "../../lib/nav";
import { useMe } from "../../hooks/useAuth";

/** Glass topbar of the signed-in layout: menu button (phones), page title, theme toggle, account menu. */
export const Topbar = forwardRef<HTMLButtonElement, { drawerOpen: boolean; onOpenDrawer: () => void }>(function Topbar(
  { drawerOpen, onOpenDrawer },
  menuButtonRef,
) {
  const { pathname } = useLocation();
  const { data: user } = useMe();

  return (
    <header className="glass sticky top-0 z-20 border-b">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button
          ref={menuButtonRef}
          type="button"
          onClick={onOpenDrawer}
          aria-label="Open menu"
          aria-expanded={drawerOpen}
          aria-controls="mobile-drawer"
          aria-haspopup="dialog"
          className="-ml-2 flex h-10 w-10 items-center justify-center rounded-lg text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg md:hidden"
        >
          <Menu className="h-5 w-5" aria-hidden />
        </button>
        <LogoMark className="md:hidden" />
        <p className="min-w-0 flex-1 truncate text-base font-semibold tracking-tight text-fg" data-testid="page-title">
          {pageTitleFor(pathname)}
        </p>
        <div className="flex items-center gap-1">
          <ThemeToggle />
          {user && <UserMenu user={user} />}
        </div>
      </div>
    </header>
  );
});
