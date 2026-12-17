import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Database, Download, ShieldCheck, Trash2 } from "lucide-react";
import { Container, PageHeader } from "../../components/layout/PageHeader";
import { Card, CardDescription, CardTitle } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { FormAlert } from "../../components/ui/Alert";
import { Skeleton } from "../../components/ui/Skeleton";
import { useMe } from "../../hooks/useAuth";
import { useDeleteAccount, useDownloadMyData, usePrivacySummary } from "../../hooks/career/usePrivacy";
import { useToast } from "../../hooks/useToast";
import { ApiError } from "../../lib/api";

const WHAT_WE_STORE = [
  { title: "Your account", body: "Name, email, theme preference, and your password as a one-way hash (never the password itself)." },
  { title: "Analyses", body: "The text extracted from each resume you upload, the job description, and the AI's result. The uploaded file itself is never stored." },
  { title: "Chats with Divya", body: "Your questions and Divya's replies, kept per analysis so the conversation continues where you left off." },
  { title: "Job tracking", body: "Jobs and applications you save or track, with your notes and reminders." },
];

export default function Privacy() {
  const { data: me } = useMe();
  const summary = usePrivacySummary();
  const download = useDownloadMyData();
  const toast = useToast();

  return (
    <Container className="max-w-3xl">
      <PageHeader
        title="Your data"
        description="See what ResumeMatch stores about you, download a copy of it, or delete your account and everything linked to it."
      />

      <div className="space-y-6">
        <Card>
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-accent-text" aria-hidden />
            <div>
              <CardTitle>What we store</CardTitle>
              <CardDescription>Only what the app needs to work. We don't sell or share your data.</CardDescription>
            </div>
          </div>
          <dl className="mt-5 grid gap-4 sm:grid-cols-2">
            {WHAT_WE_STORE.map((item) => (
              <div key={item.title}>
                <dt className="text-sm font-medium text-fg">{item.title}</dt>
                <dd className="mt-1 text-sm text-fg-muted">{item.body}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-5 rounded-lg bg-surface-2 px-3.5 py-3 text-sm text-fg-muted">
            To save AI quota, analysis results are also cached for 30 days under a hash of the resume and job description. The cache holds no
            name, email or account id, so it can't be linked back to you, and it expires on its own.
          </p>
        </Card>

        <Card>
          <div className="flex items-start gap-3">
            <Database className="mt-0.5 h-5 w-5 shrink-0 text-accent-text" aria-hidden />
            <div>
              <CardTitle>Stored for your account</CardTitle>
              <CardDescription>Records linked to {me?.email ?? "your account"} right now.</CardDescription>
            </div>
          </div>
          {summary.isPending ? (
            <div className="mt-5 space-y-2" aria-busy="true">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-10" />
              ))}
            </div>
          ) : summary.isError ? (
            <div className="mt-5 flex flex-wrap items-center gap-3 text-sm text-fg-muted">
              Couldn't load the counts.
              <Button variant="secondary" size="sm" onClick={() => summary.refetch()}>
                Try again
              </Button>
            </div>
          ) : (
            <ul className="mt-5 divide-y divide-border rounded-lg border border-border">
              {summary.data.collections.map((c) => (
                <li key={c.model} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                  <span className="text-fg">{c.label}</span>
                  <span className="font-medium tabular-nums text-fg">{c.count.toLocaleString("en-IN")}</span>
                </li>
              ))}
              <li className="flex items-center justify-between gap-3 bg-surface-2 px-4 py-2.5 text-sm font-semibold">
                <span className="text-fg">Total records</span>
                <span className="tabular-nums text-fg">{summary.data.total.toLocaleString("en-IN")}</span>
              </li>
            </ul>
          )}
          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button
              leftIcon={<Download className="h-4 w-4" aria-hidden />}
              loading={download.isPending}
              onClick={() =>
                download.mutate(undefined, {
                  onSuccess: (name) => toast(`Downloaded ${name}`, "success"),
                  onError: (err) => toast(err instanceof ApiError ? err.message : "Couldn't prepare your download.", "error"),
                })
              }
            >
              Download my data
            </Button>
            <p className="text-sm text-fg-muted">A JSON file with your account and every record listed above.</p>
          </div>
        </Card>

        <DangerZone isDemo={!!me?.isDemo} />
      </div>
    </Container>
  );
}

function DangerZone({ isDemo }: { isDemo: boolean }) {
  const toast = useToast();
  const del = useDeleteAccount({ onDeleted: () => toast("Your account and data have been deleted.", "success") });
  const [confirmText, setConfirmText] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const ready = confirmText === "DELETE" && password.length > 0 && !isDemo;

  function openDialog(e: FormEvent) {
    e.preventDefault();
    if (!ready) return;
    setError(null);
    setDialogOpen(true);
  }

  function closeDialog() {
    setDialogOpen(false);
    triggerRef.current?.focus();
  }

  function confirmDelete() {
    del.mutate(
      { confirm: "DELETE", password },
      {
        onError: (err) => {
          setDialogOpen(false);
          setError(err instanceof ApiError ? err.message : "Couldn't delete your account. Please try again.");
          setPassword("");
          // Wait for the dialog to unmount before moving focus.
          setTimeout(() => passwordRef.current?.focus(), 0);
        },
      },
    );
  }

  return (
    <Card className="border-danger/40">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden />
        <div>
          <CardTitle>Danger zone</CardTitle>
          <CardDescription>
            Deleting your account permanently removes your profile and every record listed above. This can't be undone. Download your data first
            if you want a copy.
          </CardDescription>
        </div>
      </div>

      {isDemo ? (
        <p className="mt-5 rounded-lg bg-surface-2 px-3.5 py-3 text-sm text-fg-muted">
          You're using the shared demo account, which can't be deleted. Create your own account to try this.
        </p>
      ) : (
        <form onSubmit={openDialog} className="mt-5 space-y-4" noValidate>
          <FormAlert message={error} />
          <Input
            label='Type "DELETE" to confirm'
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
          />
          <Input
            ref={passwordRef}
            label="Your password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
          <Button ref={triggerRef} type="submit" variant="danger" disabled={!ready} leftIcon={<Trash2 className="h-4 w-4" aria-hidden />}>
            Delete my account
          </Button>
        </form>
      )}

      <AnimatePresence>
        {dialogOpen && <ConfirmDialog busy={del.isPending} onCancel={closeDialog} onConfirm={confirmDelete} />}
      </AnimatePresence>
    </Card>
  );
}

/** Modal confirmation. Focus starts on Cancel, Tab is trapped inside, Escape cancels. */
function ConfirmDialog({ busy, onCancel, onConfirm }: { busy: boolean; onCancel: () => void; onConfirm: () => void }) {
  const titleId = useId();
  const descId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) {
        e.preventDefault();
        onCancel();
      }
      if (e.key !== "Tab" || !panelRef.current) return;
      const focusable = panelRef.current.querySelectorAll<HTMLElement>("button:not([disabled])");
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [busy, onCancel]);

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-end justify-center bg-fg/40 p-4 sm:items-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      onMouseDown={(e) => e.target === e.currentTarget && !busy && onCancel()}
    >
      <motion.div
        ref={panelRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        className="w-full max-w-md rounded-card border border-border bg-surface p-6 shadow-pop"
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.98 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      >
        <h2 id={titleId} className="text-lg font-semibold text-fg">
          Delete your account permanently?
        </h2>
        <p id={descId} className="mt-2 text-sm text-fg-muted">
          Your account, analyses, chats and tracked jobs will be erased right away. You'll be logged out and this can't be undone.
        </p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button ref={cancelRef} variant="secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button variant="danger" onClick={onConfirm} loading={busy}>
            Yes, delete everything
          </Button>
        </div>
      </motion.div>
    </motion.div>
  );
}
