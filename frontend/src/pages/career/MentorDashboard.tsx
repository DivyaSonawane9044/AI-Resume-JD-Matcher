import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { ArrowLeft, CalendarCheck, HandHelping, Inbox, Info, UserRound } from "lucide-react";
import { Divya } from "../../components/divya/Divya";
import { Container, PageHeader } from "../../components/layout/PageHeader";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { Skeleton } from "../../components/ui/Skeleton";
import { TabPanel, Tabs } from "../../components/ui/Tabs";
import { BookingCard } from "../../components/career/BookingCard";
import { MentorProfileForm } from "../../components/career/MentorProfileForm";
import { useMyBookings, useMyMentorProfile, useSaveMentorProfile, useUpdateBooking } from "../../hooks/career/useMentors";
import { useToast } from "../../hooks/useToast";
import { errorMessage } from "../../lib/errors";
import { STATUS_LABELS, viewerTimeZone, zoneLabel } from "../../lib/career/mentors";
import type { BookingStatus, MentorBooking } from "../../types/career/mentors";

type View = "requests" | "bookings" | "profile";

const isOpen = (b: MentorBooking) => b.status === "requested" || b.status === "accepted";
/** Open items first (soonest first), then history (latest first). */
const order = (list: MentorBooking[]) => [
  ...list.filter(isOpen).sort((a, b) => a.slotStart.localeCompare(b.slotStart)),
  ...list.filter((b) => !isOpen(b)).sort((a, b) => b.slotStart.localeCompare(a.slotStart)),
];

function BookingList({ items, empty }: { items: MentorBooking[]; empty: ReactNode }) {
  const update = useUpdateBooking();
  const toast = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);
  if (!items.length) return <>{empty}</>;
  return (
    <ul className="space-y-3">
      {order(items).map((b) => (
        <BookingCard
          key={b.id}
          booking={b}
          pending={update.isPending && busyId === b.id}
          onUpdate={(patch) => {
            setBusyId(b.id);
            update.mutate(
              { id: b.id, ...patch },
              {
                onSuccess: ({ booking }) => toast(patch.status ? `Booking ${STATUS_LABELS[booking.status as BookingStatus].toLowerCase()}` : "Note saved"),
                onError: (e) => toast(errorMessage(e) ?? "Couldn't update the booking.", "error"),
              },
            );
          }}
        />
      ))}
    </ul>
  );
}

export default function MentorDashboard() {
  const me = useMyMentorProfile();
  const bookings = useMyBookings();
  const save = useSaveMentorProfile();
  const toast = useToast();
  const isMentor = !!me.data?.profile;
  const [view, setView] = useState<View | null>(null);
  const current: View = view ?? (isMentor ? "requests" : me.data ? "profile" : "bookings");

  const pendingRequests = bookings.data?.asMentor.filter((b) => b.status === "requested").length ?? 0;

  return (
    <Container className="max-w-4xl">
      <Link
        to="/mentors"
        className="mb-6 inline-flex items-center gap-1.5 rounded text-sm font-medium text-fg-muted hover:text-fg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/20"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden /> All mentors
      </Link>
      <PageHeader
        title="Mentor dashboard"
        description={`Your sessions as a mentee and, if you've opted in, as a mentor. Times are in ${viewerTimeZone()} (${zoneLabel()}).`}
      />

      <Tabs<View>
        label="Mentor dashboard sections"
        idPrefix="mentor-dash"
        value={current}
        onChange={setView}
        className="mb-6"
        tabs={[
          {
            id: "requests",
            label: "Requests to me",
            icon: <Inbox className="h-4 w-4" aria-hidden />,
            badge: pendingRequests ? <Badge tone="warning">{pendingRequests}</Badge> : undefined,
          },
          { id: "bookings", label: "My bookings", icon: <CalendarCheck className="h-4 w-4" aria-hidden /> },
          { id: "profile", label: isMentor ? "Mentor profile" : "Become a mentor", icon: <UserRound className="h-4 w-4" aria-hidden /> },
        ]}
      />

      <TabPanel idPrefix="mentor-dash" id={current}>
        {current === "profile" ? (
          me.isPending ? (
            <Skeleton className="h-96" />
          ) : me.isError ? (
            <EmptyState title="Couldn't load your profile" description={errorMessage(me.error) ?? undefined} action={<Button variant="secondary" onClick={() => me.refetch()}>Try again</Button>} />
          ) : !me.data.canMentor ? (
            <p className="flex items-start gap-2 rounded-card border border-border bg-surface-2 p-4 text-sm text-fg-muted" role="note">
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> Mentoring is turned off for the shared demo account, because everyone using it would see the same
              bookings and meeting links. Create a free account to offer sessions.
            </p>
          ) : (
            <div className="rounded-card border border-border bg-surface p-5 shadow-card sm:p-6">
              {!isMentor && (
                <div className="mb-6 flex flex-col gap-3 rounded-lg bg-accent-soft p-4 sm:flex-row sm:items-center">
                  <HandHelping className="h-6 w-6 shrink-0 text-accent-text" aria-hidden />
                  <p className="text-sm text-fg">
                    Mentoring is opt-in and free. You choose your slots, every request needs your approval, and your meeting link is only shared after you accept.
                  </p>
                </div>
              )}
              <MentorProfileForm
                key={me.data.profile?.updatedAt ?? "new"}
                profile={me.data.profile}
                suggestedName={me.data.suggestedName}
                pending={save.isPending}
                error={save.error}
                onSubmit={(input) =>
                  save.mutate(input, {
                    onSuccess: () => toast(isMentor ? "Profile saved" : "You're now a mentor. Thank you!"),
                  })
                }
              />
            </div>
          )
        ) : bookings.isPending ? (
          <div className="space-y-3">
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
          </div>
        ) : bookings.isError ? (
          <EmptyState
            title="Couldn't load your bookings"
            description={errorMessage(bookings.error) ?? undefined}
            action={<Button variant="secondary" onClick={() => bookings.refetch()}>Try again</Button>}
          />
        ) : current === "requests" ? (
          <BookingList
            items={bookings.data.asMentor}
            empty={
              <EmptyState
                illustration={<Divya mood="idle" size={88} />}
                title={isMentor ? "No requests yet" : "You're not mentoring yet"}
                description={isMentor ? "When someone requests one of your slots, it shows up here for you to accept or decline." : "Open a few slots and members can request time with you."}
                action={isMentor ? undefined : <Button onClick={() => setView("profile")}>Become a mentor</Button>}
              />
            }
          />
        ) : (
          <BookingList
            items={bookings.data.asMentee}
            empty={
              <EmptyState
                illustration={<Divya mood="waving" size={88} />}
                title="No bookings yet"
                description="Find a mentor with an open slot and send a request."
                action={
                  <Link to="/mentors" className="text-sm font-medium text-accent-text underline-offset-4 hover:underline">
                    Browse mentors
                  </Link>
                }
              />
            }
          />
        )}
      </TabPanel>
    </Container>
  );
}
