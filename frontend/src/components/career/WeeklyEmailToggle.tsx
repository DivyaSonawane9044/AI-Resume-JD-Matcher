import { Info, Send } from "lucide-react";
import { Card, CardDescription, CardTitle } from "../ui/Card";
import { Button } from "../ui/Button";
import { Skeleton } from "../ui/Skeleton";
import { ToggleSwitch } from "./ToggleSwitch";
import { useNotificationPrefs, useSendTestWeeklyEmail, useSetWeeklyEmail } from "../../hooks/career/useNotificationPrefs";
import { useToast } from "../../hooks/useToast";
import { errorMessage } from "../../lib/errors";
import { cn } from "../../lib/cn";

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

/**
 * Opt-in for the weekly career report email: a switch, a "Send me a test" button and a status line
 * (explains when the server has no email provider configured). Renders its own Card; the heading id
 * is "weekly-email-heading" so a wrapping <section aria-labelledby> can point at it.
 */
export function WeeklyEmailToggle({ className }: { className?: string }) {
  const { data, isPending, isError, refetch } = useNotificationPrefs();
  const setWeekly = useSetWeeklyEmail();
  const test = useSendTestWeeklyEmail();
  const toast = useToast();

  const on = data?.prefs.weeklyReportEmail ?? false;
  const available = data?.email.available ?? true;
  const configured = data?.email.configured ?? false;

  function change(next: boolean) {
    setWeekly.mutate(next, {
      onSuccess: () => toast(next ? "Weekly report email turned on" : "Weekly report email turned off"),
      onError: (err) => toast(errorMessage(err) ?? "Couldn't save that. Please try again.", "error"),
    });
  }

  const testStatus = test.isSuccess
    ? test.data.delivered
      ? `Test sent to ${test.data.to}. Check your inbox (and spam folder).`
      : "Email isn't set up on this server, so the test was written to the server log instead of sent."
    : test.isError
      ? errorMessage(test.error)
      : null;

  return (
    <Card className={className}>
      <CardTitle id="weekly-email-heading">Weekly report email</CardTitle>
      <CardDescription>Once a week: applications sent, replies, and your next three steps. Off unless you turn it on.</CardDescription>

      {isPending ? (
        <div className="mt-5 space-y-3" role="status" aria-label="Loading email settings">
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-9 w-36" />
        </div>
      ) : isError || !data ? (
        <div className="mt-5 flex flex-wrap items-center gap-3 text-sm text-fg-muted">
          Couldn't load your email settings.
          <Button variant="secondary" size="sm" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          <ToggleSwitch
            checked={on}
            onChange={change}
            disabled={!available}
            busy={setWeekly.isPending}
            label="Email me my weekly report"
            description={
              <>
                Sent to <span className="break-all font-medium text-fg">{data.email.to}</span>
                {data.prefs.lastWeeklySentAt ? ` · last sent ${dateFmt.format(new Date(data.prefs.lastWeeklySentAt))}` : ""}
              </>
            }
          />

          {!available ? (
            <p className="flex gap-2 rounded-lg bg-surface-2 px-3 py-2.5 text-sm text-fg-muted">
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              Email reports are turned off for the shared demo account. Create your own account to get them.
            </p>
          ) : (
            !configured && (
              <p className="flex gap-2 rounded-lg bg-warning-soft px-3 py-2.5 text-sm text-warning">
                <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span>
                  Email sending isn't set up on this server yet, so reports are logged instead of sent. Your choice is saved and will start working once
                  email is configured.
                </span>
              </p>
            )
          )}

          {available && (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
              <Button
                variant="secondary"
                size="sm"
                className="self-start"
                loading={test.isPending}
                leftIcon={<Send className="h-4 w-4" aria-hidden />}
                onClick={() => test.mutate()}
              >
                Send me a test
              </Button>
              <p
                role="status"
                className={cn("text-sm", test.isError ? "text-danger" : test.data?.delivered ? "text-success" : "text-fg-muted")}
              >
                {testStatus}
              </p>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
