import { useId, useState, type FormEvent } from "react";
import { BadgeCheck, Trash2 } from "lucide-react";
import { Drawer } from "./Drawer";
import { Button } from "../ui/Button";
import { Input, fieldClasses } from "../ui/Input";
import { FormAlert } from "../ui/Alert";
import { useDeleteContact, useSaveContact } from "../../hooks/useNetwork";
import { useToast } from "../../hooks/useToast";
import { errorMessage, fieldErrors } from "../../lib/errors";
import { cn } from "../../lib/cn";
import { isEmail, isHttpsUrl } from "./format";
import type { Contact, ContactInput } from "../../types/network";

const SOURCES = ["LinkedIn", "Met at an event", "Referral", "Alumni network", "Former colleague", "Job post"];

type Form = Required<Omit<ContactInput, "tags">> & { tags: string };

const fromContact = (c?: Contact): Form => ({
  name: c?.name ?? "",
  role: c?.role ?? "",
  company: c?.company ?? "",
  specialisation: c?.specialisation ?? "",
  profileUrl: c?.profileUrl ?? "",
  email: c?.email ?? "",
  source: c?.source ?? "",
  verified: c?.verified ?? false,
  tags: c?.tags.join(", ") ?? "",
  notes: c?.notes ?? "",
});

/** Client-side checks, same rules as the API. */
function validateContact(f: Form): Record<string, string> {
  const e: Record<string, string> = {};
  if (!f.name.trim()) e.name = "Enter their name.";
  if (f.profileUrl.trim() && !isHttpsUrl(f.profileUrl.trim())) e.profileUrl = "Paste a full https:// link, e.g. https://www.linkedin.com/in/their-name.";
  if (f.email.trim() && !isEmail(f.email.trim())) e.email = "Enter a valid email address.";
  return e;
}

/** Add / edit a contact the user knows. We never look people up: every field is typed or pasted by the user. */
export function ContactDrawer({ contact, onClose, onSaved }: { contact?: Contact; onClose: () => void; onSaved?: (c: Contact) => void }) {
  const formId = useId();
  const [form, setForm] = useState<Form>(() => fromContact(contact));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const save = useSaveContact();
  const del = useDeleteContact();
  const toast = useToast();
  const server = fieldErrors(save.error);
  const err = (k: string) => errors[k] || server[k];
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next = validateContact(form);
    setErrors(next);
    if (Object.keys(next).length) return;
    const input: ContactInput = {
      name: form.name.trim(),
      role: form.role.trim(),
      company: form.company.trim(),
      specialisation: form.specialisation.trim(),
      profileUrl: form.profileUrl.trim(),
      email: form.email.trim(),
      source: form.source.trim(),
      verified: form.verified,
      tags: [...new Set(form.tags.split(",").map((t) => t.trim()).filter(Boolean))].slice(0, 20),
      notes: form.notes,
    };
    save.mutate(
      { id: contact?.id, input },
      {
        onSuccess: ({ contact: saved }) => {
          toast(contact ? "Contact updated" : "Contact added");
          onSaved?.(saved);
          onClose();
        },
      },
    );
  }

  function onDelete() {
    if (!contact) return;
    del.mutate(contact.id, {
      onSuccess: () => {
        toast("Contact deleted");
        onClose();
      },
      onError: (error) => toast(errorMessage(error) ?? "Couldn't delete the contact.", "error"),
    });
  }

  return (
    <Drawer
      title={contact ? `Edit ${contact.name}` : "Add a contact"}
      description="Only people you know or found yourself. Paste their public profile link; we never look anyone up."
      onClose={onClose}
      footer={
        <>
          {contact &&
            (confirmDelete ? (
              <Button variant="danger" onClick={onDelete} loading={del.isPending} className="mr-auto">
                Delete contact and their messages
              </Button>
            ) : (
              <Button variant="ghost" onClick={() => setConfirmDelete(true)} className="mr-auto" leftIcon={<Trash2 className="h-4 w-4" aria-hidden />}>
                Delete
              </Button>
            ))}
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={save.isPending}>
            {contact ? "Save changes" : "Add contact"}
          </Button>
        </>
      }
    >
      <FormAlert message={save.isError && !Object.keys(server).length ? errorMessage(save.error) : null} />
      <form id={formId} onSubmit={onSubmit} noValidate className="space-y-4">
        <Input label="Name" value={form.name} onChange={(e) => set("name", e.target.value)} maxLength={100} error={err("name")} autoFocus />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Role / designation" placeholder="e.g. Technical Recruiter" value={form.role} onChange={(e) => set("role", e.target.value)} maxLength={120} error={err("role")} />
          <Input label="Company" value={form.company} onChange={(e) => set("company", e.target.value)} maxLength={120} error={err("company")} />
        </div>
        <Input
          label="Hires for (optional)"
          placeholder="e.g. Frontend and mobile engineers"
          value={form.specialisation}
          onChange={(e) => set("specialisation", e.target.value)}
          maxLength={160}
          error={err("specialisation")}
        />
        <Input
          label="Public profile link (optional)"
          type="url"
          inputMode="url"
          placeholder="https://www.linkedin.com/in/…"
          value={form.profileUrl}
          onChange={(e) => set("profileUrl", e.target.value)}
          maxLength={500}
          error={err("profileUrl")}
          hint="Copy it from their profile page. https links only."
        />
        <Input label="Email (optional)" type="email" value={form.email} onChange={(e) => set("email", e.target.value)} maxLength={254} error={err("email")} />
        <div>
          <label htmlFor={`${formId}-source`} className="mb-1.5 block text-sm font-medium text-fg">
            How you know them
          </label>
          <input
            id={`${formId}-source`}
            list={`${formId}-sources`}
            value={form.source}
            onChange={(e) => set("source", e.target.value)}
            maxLength={120}
            placeholder="e.g. Met at an event"
            className={cn(fieldClasses, "border-border")}
          />
          <datalist id={`${formId}-sources`}>
            {SOURCES.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </div>
        <Input label="Tags (comma-separated)" placeholder="e.g. frontend, bengaluru" value={form.tags} onChange={(e) => set("tags", e.target.value)} error={err("tags")} />
        <div>
          <label htmlFor={`${formId}-notes`} className="mb-1.5 block text-sm font-medium text-fg">
            Notes
          </label>
          <textarea
            id={`${formId}-notes`}
            rows={3}
            maxLength={4000}
            value={form.notes}
            onChange={(e) => set("notes", e.target.value)}
            className={cn(fieldClasses, "resize-y border-border")}
          />
        </div>
        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-surface-2 p-3 text-sm">
          <input type="checkbox" checked={form.verified} onChange={(e) => set("verified", e.target.checked)} className="mt-0.5 h-4 w-4 accent-accent" />
          <span>
            <span className="inline-flex items-center gap-1 font-medium text-fg">
              <BadgeCheck className="h-4 w-4 text-success" aria-hidden />
              Confirmed by you
            </span>
            <span className="mt-0.5 block text-fg-muted">Tick this once you've checked that this person and their profile are real. It's your own note; we don't verify anyone.</span>
          </span>
        </label>
      </form>
    </Drawer>
  );
}
