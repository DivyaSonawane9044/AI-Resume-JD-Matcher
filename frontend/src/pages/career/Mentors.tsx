import { useEffect, useState } from "react";
import { Link } from "react-router";
import { motion } from "framer-motion";
import { Search, ShieldCheck, UserPlus } from "lucide-react";
import { Divya } from "../../components/divya/Divya";
import { Container, PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/Button";
import { buttonClasses } from "../../components/ui/buttonStyles";
import { EmptyState } from "../../components/ui/EmptyState";
import { fieldClasses } from "../../components/ui/Input";
import { Skeleton } from "../../components/ui/Skeleton";
import { MentorCard } from "../../components/career/MentorCard";
import { useMentorDirectory, useMyMentorProfile } from "../../hooks/career/useMentors";
import { cn } from "../../lib/cn";
import { errorMessage } from "../../lib/errors";
import { fadeUp, staggerContainer } from "../../lib/motion";
import { viewerTimeZone, zoneLabel } from "../../lib/career/mentors";

export default function Mentors() {
  const [expertise, setExpertise] = useState("");
  const [language, setLanguage] = useState("");
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    const t = window.setTimeout(() => setQ(search.trim()), 300);
    return () => window.clearTimeout(t);
  }, [search]);

  const { data, isPending, isError, error, refetch } = useMentorDirectory({ expertise, language, q });
  const mine = useMyMentorProfile();
  const isMentor = !!mine.data?.profile;
  const filtered = !!expertise || !!language || !!q;
  const mentors = data?.mentors ?? [];

  const cta = (
    <Link to="/mentors/me" className={buttonClasses({ variant: isMentor ? "secondary" : "primary" })}>
      <UserPlus className="h-4 w-4" aria-hidden />
      {isMentor ? "My mentor dashboard" : "Become a mentor"}
    </Link>
  );

  return (
    <Container>
      <PageHeader
        title="Book a mentor"
        description="Free 1:1 sessions with other members who volunteered their time. Request a slot; the mentor's meeting link appears once they accept."
        actions={cta}
      />

      <p className="mb-6 flex items-start gap-2 rounded-card border border-border bg-surface-2 p-3 text-sm text-fg-muted" role="note">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        Mentors are fellow users, not verified professionals. Meet only through the link shown after acceptance, and never share passwords or pay anyone.
      </p>

      <div className="mb-6 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
        <div className="relative">
          <label htmlFor="mentor-search" className="sr-only">
            Search mentors
          </label>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" aria-hidden />
          <input
            id="mentor-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, skill or role"
            className={cn(fieldClasses, "border-border pl-9")}
          />
        </div>
        <div>
          <label htmlFor="mentor-expertise" className="sr-only">
            Expertise
          </label>
          <select id="mentor-expertise" value={expertise} onChange={(e) => setExpertise(e.target.value)} className={cn(fieldClasses, "border-border sm:w-48")}>
            <option value="">All expertise</option>
            {(data?.facets.expertise ?? []).map((x) => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
            {expertise && !data?.facets.expertise.includes(expertise) && <option value={expertise}>{expertise}</option>}
          </select>
        </div>
        <div>
          <label htmlFor="mentor-language" className="sr-only">
            Language
          </label>
          <select id="mentor-language" value={language} onChange={(e) => setLanguage(e.target.value)} className={cn(fieldClasses, "border-border sm:w-40")}>
            <option value="">Any language</option>
            {(data?.facets.languages ?? []).map((x) => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
            {language && !data?.facets.languages.includes(language) && <option value={language}>{language}</option>}
          </select>
        </div>
      </div>

      <p className="mb-3 text-xs text-fg-subtle">
        Times shown in your time zone: {viewerTimeZone()} ({zoneLabel()})
      </p>
      <p className="sr-only" aria-live="polite">
        {data ? `${mentors.length} ${mentors.length === 1 ? "mentor" : "mentors"} found` : ""}
      </p>

      {isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-56" />
          ))}
        </div>
      ) : isError ? (
        <EmptyState
          title="Couldn't load mentors"
          description={errorMessage(error) ?? "Please check your connection."}
          action={
            <Button variant="secondary" onClick={() => refetch()}>
              Try again
            </Button>
          }
        />
      ) : mentors.length === 0 ? (
        filtered ? (
          <EmptyState
            illustration={<Divya mood="thinking" size={88} />}
            title="No mentors match those filters"
            description="Try another skill or language."
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setExpertise("");
                  setLanguage("");
                  setSearch("");
                }}
              >
                Clear filters
              </Button>
            }
          />
        ) : (
          <EmptyState
            illustration={<Divya mood="encouraging" size={104} />}
            title="No mentors have opened slots yet — be the first"
            description="This is a new, volunteer-run space, so there's nobody here yet (we'll never fill it with made-up profiles). If you can spare 30 minutes to help someone a step behind you, open a few slots."
            action={cta}
          />
        )
      ) : (
        <motion.ul variants={staggerContainer()} initial="initial" animate="animate" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {mentors.map((m) => (
            <motion.li key={m.userId} variants={fadeUp}>
              <MentorCard mentor={m} />
            </motion.li>
          ))}
        </motion.ul>
      )}
    </Container>
  );
}
