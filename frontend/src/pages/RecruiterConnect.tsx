import { useMemo, useState } from "react";
import { ShieldCheck, UserPlus } from "lucide-react";
import { Container, PageHeader } from "../components/layout/PageHeader";
import { Button } from "../components/ui/Button";
import { Badge } from "../components/ui/Badge";
import { Skeleton } from "../components/ui/Skeleton";
import { EmptyState } from "../components/ui/EmptyState";
import { TabPanel, Tabs } from "../components/ui/Tabs";
import { fieldClasses } from "../components/ui/Input";
import { Divya } from "../components/divya/Divya";
import { ContactCard } from "../components/network/ContactList";
import { ContactDrawer } from "../components/network/ContactDrawer";
import { Composer } from "../components/network/Composer";
import { OutreachList } from "../components/network/OutreachList";
import { FollowUpList } from "../components/network/FollowUps";
import { NetworkStatsPanel } from "../components/network/NetworkStatsPanel";
import { useContacts, useNetworkStats, useOutreach, useReminders } from "../hooks/useNetwork";
import { errorMessage } from "../lib/errors";
import { cn } from "../lib/cn";
import type { Contact, Outreach } from "../types/network";

type Tab = "contacts" | "outreach" | "followups";

function ListSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: 3 }, (_, i) => (
        <Skeleton key={i} className="h-28 w-full rounded-card" />
      ))}
    </div>
  );
}

function LoadError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <EmptyState
      illustration={<Divya mood="encouraging" size={80} decorative />}
      title="Couldn't load this"
      description={errorMessage(error) ?? undefined}
      action={<Button onClick={retry}>Try again</Button>}
    />
  );
}

export default function RecruiterConnect() {
  const [tab, setTab] = useState<Tab>("contacts");
  const [search, setSearch] = useState("");
  const [ahead, setAhead] = useState(false);
  const [drawer, setDrawer] = useState<{ contact?: Contact } | null>(null);
  const [composer, setComposer] = useState<{ contact?: Contact; outreach?: Outreach } | null>(null);

  const contacts = useContacts();
  const outreach = useOutreach();
  const reminders = useReminders(ahead ? 7 : 0);
  const stats = useNetworkStats();

  const dueCount = (reminders.data?.counts.overdue ?? 0) + (reminders.data?.counts.due ?? 0);
  const contactList = useMemo(() => contacts.data ?? [], [contacts.data]);
  const shownContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return contactList;
    return contactList.filter((c) => `${c.name} ${c.company} ${c.role} ${c.specialisation} ${c.tags.join(" ")}`.toLowerCase().includes(q));
  }, [contactList, search]);

  const addButton = (
    <Button onClick={() => setDrawer({})} leftIcon={<UserPlus className="h-4 w-4" aria-hidden />}>
      Add contact
    </Button>
  );

  return (
    <Container>
      <PageHeader
        title="Recruiter Connect"
        description="Keep track of the recruiters and hiring managers you know, draft honest messages, and never miss a follow-up."
        actions={addButton}
      />
      <div role="note" className="mb-6 flex gap-2.5 rounded-lg border border-border bg-surface-2 px-4 py-3 text-sm">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
        <p className="text-fg-muted">
          <strong className="font-semibold text-fg">Only people you add.</strong> We don't search for or suggest anyone, and nothing is sent from here: you copy a
          message or open your email or their profile, send it yourself, then mark it as sent.
        </p>
      </div>

      <NetworkStatsPanel stats={stats.data} isPending={stats.isPending} isError={stats.isError} />

      <Tabs
        idPrefix="network"
        label="Recruiter Connect"
        value={tab}
        onChange={setTab}
        className="mb-6"
        tabs={[
          { id: "contacts", label: "Contacts", badge: contacts.data ? <Badge>{contacts.data.length}</Badge> : undefined },
          { id: "outreach", label: "Outreach", badge: outreach.data ? <Badge>{outreach.data.length}</Badge> : undefined },
          { id: "followups", label: "Follow-ups", badge: dueCount ? <Badge tone="warning">{dueCount}</Badge> : undefined },
        ]}
      />

      {tab === "contacts" && (
        <TabPanel idPrefix="network" id="contacts">
          {contacts.isPending ? (
            <ListSkeleton />
          ) : contacts.isError ? (
            <LoadError error={contacts.error} retry={() => contacts.refetch()} />
          ) : contactList.length === 0 ? (
            <EmptyState
              illustration={<Divya mood="waving" size={96} decorative />}
              title="Add the first person you know"
              description="A recruiter you met at an event, a hiring manager from LinkedIn, a friend who can refer you. Paste their public profile link and note how you know them."
              action={addButton}
            />
          ) : (
            <div className="space-y-4">
              <div className="sm:max-w-xs">
                <label htmlFor="contact-search" className="sr-only">
                  Search contacts
                </label>
                <input
                  id="contact-search"
                  type="search"
                  placeholder="Search name, company, tag"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className={cn(fieldClasses, "border-border")}
                />
              </div>
              {shownContacts.length === 0 ? (
                <p className="text-sm text-fg-muted">No contacts match “{search}”.</p>
              ) : (
                <ul className="space-y-3">
                  {shownContacts.map((c) => (
                    <li key={c.id}>
                      <ContactCard
                        contact={c}
                        onEdit={(contact) => setDrawer({ contact })}
                        onDraft={(contact) => setComposer({ contact })}
                        onOpenOutreach={(o) => setComposer({ outreach: o })}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </TabPanel>
      )}

      {tab === "outreach" && (
        <TabPanel idPrefix="network" id="outreach">
          {outreach.isPending || contacts.isPending ? (
            <ListSkeleton />
          ) : outreach.isError ? (
            <LoadError error={outreach.error} retry={() => outreach.refetch()} />
          ) : outreach.data.length === 0 ? (
            <EmptyState
              illustration={<Divya mood="idle" size={88} decorative />}
              title="No messages yet"
              description={contactList.length ? "Pick a contact and draft your first message." : "Add a contact first, then draft a message to them."}
              action={
                contactList.length ? <Button onClick={() => setComposer({})}>Draft a message</Button> : addButton
              }
            />
          ) : (
            <OutreachList outreach={outreach.data} contacts={contactList} onOpen={(o) => setComposer({ outreach: o })} />
          )}
        </TabPanel>
      )}

      {tab === "followups" && (
        <TabPanel idPrefix="network" id="followups">
          <label className="mb-4 inline-flex cursor-pointer items-center gap-2 text-sm text-fg-muted">
            <input type="checkbox" checked={ahead} onChange={(e) => setAhead(e.target.checked)} className="h-4 w-4 accent-accent" />
            Also show the next 7 days
          </label>
          {reminders.isPending ? (
            <ListSkeleton />
          ) : reminders.isError ? (
            <LoadError error={reminders.error} retry={() => reminders.refetch()} />
          ) : reminders.data.reminders.length === 0 ? (
            <EmptyState
              illustration={<Divya mood="happy" size={88} decorative />}
              title="You're all caught up"
              description="When you mark a message as sent, we suggest a follow-up date and it shows up here when it's due."
            />
          ) : (
            <FollowUpList reminders={reminders.data.reminders} onOpen={(o) => setComposer({ outreach: o })} />
          )}
        </TabPanel>
      )}

      {drawer && <ContactDrawer contact={drawer.contact} onClose={() => setDrawer(null)} />}
      {composer && <Composer contacts={contactList} contact={composer.contact} outreach={composer.outreach} onClose={() => setComposer(null)} />}
    </Container>
  );
}
