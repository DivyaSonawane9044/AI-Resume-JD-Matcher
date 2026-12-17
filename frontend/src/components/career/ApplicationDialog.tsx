import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { Button } from "../ui/Button";
import { FormAlert } from "../ui/Alert";
import { Input, fieldClasses } from "../ui/Input";
import { useCreateApplication, useUpdateApplication } from "../../hooks/career/useApplications";
import { useToast } from "../../hooks/useToast";
import { errorMessage, fieldErrors } from "../../lib/errors";
import { cn } from "../../lib/cn";
import { PLATFORMS, fromDateInput, toDateInput } from "../../lib/career/applications";
import { APPLICATION_STAGES, STAGE_LABELS, type Application, type ApplicationStage } from "../../types/career/application";

type Form = {
  title: string;
  company: string;
  location: string;
  jobUrl: string;
  platform: string;
  stage: ApplicationStage;
  salaryMin: string;
  salaryMax: string;
  currency: string;
  notes: string;
  reminder: string;
};

const fromApp = (a?: Application, stage: ApplicationStage = "saved"): Form => ({
  title: a?.title ?? "",
  company: a?.company ?? "",
  location: a?.location ?? "",
  jobUrl: a?.jobUrl ?? "",
  platform: a?.platform ?? "",
  stage: a?.stage ?? stage,
  salaryMin: a?.salary.min != null ? String(a.salary.min) : "",
  salaryMax: a?.salary.max != null ? String(a.salary.max) : "",
  currency: a?.salary.currency ?? "INR",
  notes: a?.notes ?? "",
  reminder: toDateInput(a?.reminderAt ?? null),
});

const num = (s: string) => (s.trim() === "" ? null : Number(s));

/**
 * Add / edit an application in a native modal <dialog> (focus trap, Escape and inert background for free).
 * Mount it only while open.
 */
export function ApplicationDialog({
  application,
  defaultStage = "saved",
  onClose,
}: {
  application?: Application;
  defaultStage?: ApplicationStage;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [form, setForm] = useState<Form>(() => fromApp(application, defaultStage));
  const create = useCreateApplication();
  const update = useUpdateApplication();
  const toast = useToast();
  const editing = !!application;
  const mutation = editing ? update : create;
  const errors = fieldErrors(mutation.error);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (typeof dialog.showModal === "function" && !dialog.open) dialog.showModal();
    else dialog.setAttribute("open", "");
    return () => {
      if (dialog.open && typeof dialog.close === "function") dialog.close();
    };
  }, []);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const body = {
      title: form.title,
      company: form.company,
      location: form.location,
      jobUrl: form.jobUrl,
      platform: form.platform,
      stage: form.stage,
      salary: { min: num(form.salaryMin), max: num(form.salaryMax), currency: form.currency },
      notes: form.notes,
      reminderAt: fromDateInput(form.reminder),
    };
    if (editing) {
      update.mutate(
        { id: application.id, patch: body },
        { onSuccess: () => (toast("Application updated"), onClose()) },
      );
    } else {
      create.mutate(body, { onSuccess: () => (toast("Application added"), onClose()) });
    }
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose(); // click on the backdrop
      }}
      className="m-auto w-[calc(100%-1.5rem)] max-w-xl rounded-card border border-border bg-surface p-0 text-fg shadow-pop backdrop:bg-fg/40 backdrop:backdrop-blur-sm"
    >
      <form onSubmit={onSubmit} noValidate className="max-h-[85dvh] overflow-y-auto p-5 sm:p-6">
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2 id={titleId} className="text-lg font-semibold tracking-tight">
            {editing ? "Edit application" : "Add an application"}
          </h2>
          <Button variant="ghost" size="icon" aria-label="Close" onClick={onClose} className="-mr-2 -mt-2">
            <X className="h-4 w-4" aria-hidden />
          </Button>
        </div>

        <FormAlert message={mutation.isError ? errorMessage(mutation.error) : null} />

        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Job title" required value={form.title} onChange={(e) => set("title", e.target.value)} error={errors.title} maxLength={160} autoFocus />
          <Input label="Company" required value={form.company} onChange={(e) => set("company", e.target.value)} error={errors.company} maxLength={120} />
          <Input label="Location" value={form.location} onChange={(e) => set("location", e.target.value)} error={errors.location} placeholder="Bengaluru · Remote" maxLength={120} />
          <div>
            <Input
              label="Platform"
              list="tracker-platforms"
              value={form.platform}
              onChange={(e) => set("platform", e.target.value)}
              error={errors.platform}
              placeholder="LinkedIn"
              maxLength={60}
            />
            <datalist id="tracker-platforms">
              {PLATFORMS.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </div>
          <Input
            label="Job link"
            type="url"
            inputMode="url"
            className="sm:col-span-2"
            value={form.jobUrl}
            onChange={(e) => set("jobUrl", e.target.value)}
            error={errors.jobUrl}
            placeholder="https://"
          />
          <div>
            <label htmlFor="tracker-stage" className="mb-1.5 block text-sm font-medium text-fg">
              Stage
            </label>
            <select id="tracker-stage" value={form.stage} onChange={(e) => set("stage", e.target.value as ApplicationStage)} className={cn(fieldClasses, "border-border")}>
              {APPLICATION_STAGES.map((s) => (
                <option key={s} value={s}>
                  {STAGE_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
          <Input
            label="Reminder"
            type="date"
            value={form.reminder}
            onChange={(e) => set("reminder", e.target.value)}
            error={errors.reminderAt}
            hint="We'll list it in your weekly report."
          />

          <fieldset className="sm:col-span-2">
            <legend className="mb-1.5 text-sm font-medium text-fg">Salary (per year, optional)</legend>
            <div className="grid grid-cols-[1fr_1fr_5.5rem] gap-2">
              <Input label="Minimum" className="[&>label]:sr-only" type="number" min={0} inputMode="numeric" placeholder="Min" value={form.salaryMin} onChange={(e) => set("salaryMin", e.target.value)} error={errors["salary.min"]} />
              <Input label="Maximum" className="[&>label]:sr-only" type="number" min={0} inputMode="numeric" placeholder="Max" value={form.salaryMax} onChange={(e) => set("salaryMax", e.target.value)} error={errors["salary.max"]} />
              <div>
                <label htmlFor="tracker-currency" className="sr-only">
                  Currency
                </label>
                <select id="tracker-currency" value={form.currency} onChange={(e) => set("currency", e.target.value)} className={cn(fieldClasses, "border-border px-2.5")}>
                  {["INR", "USD", "EUR", "GBP"].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>
          </fieldset>

          <div className="sm:col-span-2">
            <label htmlFor="tracker-notes" className="mb-1.5 block text-sm font-medium text-fg">
              Notes
            </label>
            <textarea
              id="tracker-notes"
              rows={3}
              maxLength={4000}
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
              placeholder="Recruiter's name, referral, what they asked…"
              className={cn(fieldClasses, "resize-y border-border")}
            />
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            {editing ? "Save changes" : "Add application"}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
