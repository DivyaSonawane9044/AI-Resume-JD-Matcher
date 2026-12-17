import { useNavigate } from "react-router";
import { motion } from "framer-motion";
import { LogOut, Moon, Sun, type LucideIcon } from "lucide-react";
import { Container, PageHeader } from "../components/layout/PageHeader";
import { Card, CardDescription, CardTitle } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Badge } from "../components/ui/Badge";
import { WeeklyEmailToggle } from "../components/career/WeeklyEmailToggle";
import { useTheme } from "../hooks/useTheme";
import { useLogout, useMe, useSaveThemePreference } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import { formatDate } from "../lib/score";
import { fadeUp, spring, staggerContainer } from "../lib/motion";
import { cn } from "../lib/cn";
import type { Theme } from "../lib/theme";

const THEMES: { id: Theme; label: string; icon: LucideIcon }[] = [
  { id: "light", label: "Light", icon: Sun },
  { id: "dark", label: "Dark", icon: Moon },
];

export default function Settings() {
  const { data: user } = useMe();
  const { theme, setTheme } = useTheme();
  const savePreference = useSaveThemePreference();
  const logout = useLogout();
  const navigate = useNavigate();
  const toast = useToast();

  function chooseTheme(next: Theme) {
    if (next === theme) return;
    setTheme(next);
    // Same as the ThemeToggle: saved to the account so it follows the user across devices.
    if (user)
      savePreference.mutate(next, {
        onError: () => toast("Couldn't save your theme to your account. It's still saved on this device.", "error"),
      });
  }

  return (
    <Container className="max-w-3xl">
      <PageHeader title="Settings" description="Manage how ResumeMatch AI looks and your account." />

      <motion.div variants={staggerContainer(0.06)} initial="initial" animate="animate" className="space-y-6">
        <motion.section variants={fadeUp} aria-labelledby="appearance-heading">
          <Card>
            <CardTitle id="appearance-heading">Appearance</CardTitle>
            <CardDescription>Choose a theme. It's saved to your account and follows you to other devices.</CardDescription>
            <div role="radiogroup" aria-labelledby="appearance-heading" className="mt-5 grid grid-cols-2 gap-3 sm:max-w-sm">
              {THEMES.map(({ id, label, icon: Icon }) => {
                const selected = theme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => chooseTheme(id)}
                    onKeyDown={(e) => {
                      if (["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(e.key)) {
                        e.preventDefault();
                        const other = THEMES.find((t) => t.id !== id)!;
                        chooseTheme(other.id);
                        (e.currentTarget.parentElement?.querySelector(`[data-theme-option="${other.id}"]`) as HTMLElement | null)?.focus();
                      }
                    }}
                    tabIndex={selected ? 0 : -1}
                    data-theme-option={id}
                    className={cn(
                      "relative flex h-12 items-center justify-center gap-2 rounded-lg border text-sm font-medium transition-colors duration-150",
                      selected ? "border-transparent text-accent-text" : "border-border text-fg-muted hover:border-border-strong hover:text-fg",
                    )}
                  >
                    {selected && (
                      <motion.span
                        layoutId="settings-theme"
                        transition={spring}
                        className="absolute inset-0 rounded-lg bg-accent-soft ring-2 ring-brand"
                        aria-hidden
                      />
                    )}
                    <Icon className="relative h-4 w-4" aria-hidden />
                    <span className="relative">{label}</span>
                  </button>
                );
              })}
            </div>
          </Card>
        </motion.section>

        <motion.section variants={fadeUp} aria-labelledby="weekly-email-heading">
          <WeeklyEmailToggle />
        </motion.section>

        {user && (
          <motion.section variants={fadeUp} aria-labelledby="account-heading">
            <Card>
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle id="account-heading">Account</CardTitle>
                {user.isDemo && <Badge tone="accent">Demo account</Badge>}
              </div>
              <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-fg-muted">Name</dt>
                  <dd className="mt-0.5 font-medium text-fg">{user.name}</dd>
                </div>
                <div>
                  <dt className="text-fg-muted">Email</dt>
                  <dd className="mt-0.5 break-all font-medium text-fg">{user.email}</dd>
                </div>
                <div>
                  <dt className="text-fg-muted">Member since</dt>
                  <dd className="mt-0.5 font-medium text-fg">{formatDate(user.createdAt)}</dd>
                </div>
              </dl>
              {user.isDemo && (
                <p className="mt-4 text-sm text-fg-muted">The demo account is shared with other visitors, so don't store anything private in it.</p>
              )}
            </Card>
          </motion.section>
        )}

        <motion.section variants={fadeUp} aria-labelledby="session-heading">
          <Card className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle id="session-heading">Sign out</CardTitle>
              <CardDescription>End your session on this device.</CardDescription>
            </div>
            <Button
              variant="secondary"
              loading={logout.isPending}
              leftIcon={<LogOut className="h-4 w-4" aria-hidden />}
              onClick={() => logout.mutate(undefined, { onSettled: () => navigate("/") })}
            >
              Sign out
            </Button>
          </Card>
        </motion.section>
      </motion.div>
    </Container>
  );
}
