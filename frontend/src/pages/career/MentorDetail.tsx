import { useState, type FormEvent } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft, CalendarCheck, Info, Languages } from "lucide-react";
import { Divya } from "../../components/divya/Divya";
import { Container } from "../../components/layout/PageHeader";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { FormAlert } from "../../components/ui/Alert";
import { EmptyState } from "../../components/ui/EmptyState";
import { Input } from "../../components/ui/Input";
import { Skeleton } from "../../components/ui/Skeleton";
import { SlotPicker } from "../../components/career/SlotPicker";
import { TextArea } from "../../components/career/TextArea";
import { useBookSlot, useMentor } from "../../hooks/career/useMentors";
import { useMe } from "../../hooks/useAuth";
import { ApiError } from "../../lib/api";
import { errorMessage, fieldErrors } from "../../lib/errors";
import { formatSlot } from "../../lib/career/mentors";
import { MENTOR_LIMITS as L, type MentorBooking } from "../../types/career/mentors";

export default function MentorDetail() {
  const { userId = "" } = useParams();
  const { data: me } = useMe();
  const isDemo = !!me?.isDemo;
  const { data: mentor, isPending, isError, error, refetch } = useMentor(userId);
  const book = useBookSlot(userId);
  const [slot, setSlot] = useState<string | null>(null);
  const [topic, setTopic] = useState("");
  const [message, setMessage] = useState("");
  const [booked, setBooked] = useState<MentorBooking | null>(null);
  const errors = fieldErrors(book.error);

  const back = (
    <Link
      to="/mentors"
      className="mb-6 inline-flex items-center gap-1.5 rounded text-sm font-medium text-fg-muted hover:text-fg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/20"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden /> All mentors
    </Link>
  );

  if (isPending) {
    return (
      <Container className="max-w-4xl">
        <Skeleton className="mb-4 h-10 w-1/2" />
        <Skeleton className="h-64" />
      </Container>
    );
  }
  if (isError || !mentor) {
    const missing = error instanceof ApiError && error.status === 404;
    return (
      <Container className="max-w-4xl">
        {back}
        <EmptyState
          illustration={<Divya mood="thinking" size={88} />}
          title={missing ? "This mentor isn't taking bookings" : "Couldn't load this mentor"}
          description={missing ? "They may have paused their profile." : (errorMessage(error) ?? "Please check your connection.")}
          action={
            missing ? undefined : (
              <Button variant="secondary" onClick={() => refetch()}>
                Try again
              </Button>
            )
          }
        />
      </Container>
    );
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!slot) return;
    book.mutate(
      { slotStart: slot, topic: topic.trim(), message: message.trim() },
      {
        onSuccess: ({ booking }) => {
          setBooked(booking);
          setSlot(null);
          setTopic("");
          setMessage("");
        },
        onError: (err) => {
          if (err instanceof ApiError && err.status === 409) setSlot(null); // slot just went; the list refetches
        },
      },
    );
  }

  return (
    <Container className="max-w-4xl">
      {back}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <section aria-labelledby="mentor-name" className="h-fit rounded-card border border-border bg-surface p-5 shadow-card sm:p-6">
          <h1 id="mentor-name" className="break-words text-2xl font-semibold tracking-tight text-fg">
            {mentor.displayName}
          </h1>
          <p className="mt-1 break-words text-fg-muted">{mentor.headline}</p>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {mentor.expertise.map((x) => (
              <Badge key={x}>{x}</Badge>
            ))}
          </div>
          <p className="mt-4 text-sm text-fg-muted">
            {mentor.yearsExperience === 0 ? "Early career" : `${mentor.yearsExperience} years experience`} · based in {mentor.timezone}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-fg-muted">
            <Languages className="h-4 w-4" aria-hidden />
            <span className="sr-only">Languages:</span> {mentor.languages.join(", ")}
          </p>
          {mentor.bio && <p className="mt-4 whitespace-pre-line break-words text-sm text-fg">{mentor.bio}</p>}
        </section>

        <section aria-labelledby="book-heading" className="rounded-card border border-border bg-surface p-5 shadow-card sm:p-6">
          <h2 id="book-heading" className="text-lg font-semibold text-fg">
            Request a session
          </h2>

          {booked && (
            <div role="status" className="mt-4 flex gap-3 rounded-lg bg-success-soft p-3 text-sm text-fg">
              <CalendarCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
              <p>
                Request sent for <strong>{formatSlot(booked.slotStart)}</strong>. {mentor.displayName} will accept or decline; the meeting link appears in{" "}
                <Link to="/mentors/me" className="font-medium text-accent-text underline underline-offset-4">
                  My bookings
                </Link>{" "}
                once they accept.
              </p>
            </div>
          )}

          {mentor.isMe ? (
            <p className="mt-4 flex items-start gap-2 text-sm text-fg-muted">
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> This is how mentees see your profile. Manage slots on your{" "}
              <Link to="/mentors/me" className="font-medium text-accent-text underline underline-offset-4">
                mentor dashboard
              </Link>
              .
            </p>
          ) : isDemo ? (
            <p className="mt-4 flex items-start gap-2 text-sm text-fg-muted" role="note">
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> Booking is turned off for the shared demo account. Create a free account to request a session.
            </p>
          ) : mentor.openSlots.length === 0 ? (
            <p className="mt-4 text-sm text-fg-muted">All of {mentor.displayName}'s slots are taken right now. Check back soon.</p>
          ) : (
            <form onSubmit={submit} noValidate className="mt-4 space-y-5">
              <FormAlert message={book.isError ? errorMessage(book.error) : null} />
              <SlotPicker slots={mentor.openSlots} value={slot} onChange={setSlot} name="mentor-slot" />
              <Input
                label="What would you like to talk about?"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                maxLength={L.topic}
                error={errors.topic}
                placeholder="Resume review for SDE-1 roles"
                required
              />
              <TextArea
                id="booking-message"
                label="Message (optional)"
                value={message}
                onChange={setMessage}
                rows={4}
                max={L.message}
                error={errors.message}
                help="Context helps them prepare. Don't include phone numbers or emails."
              />
              <Button type="submit" className="w-full sm:w-auto" loading={book.isPending} disabled={!slot || topic.trim().length < 3}>
                {slot ? "Send request" : "Pick a time first"}
              </Button>
            </form>
          )}
        </section>
      </div>
    </Container>
  );
}
