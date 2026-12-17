import { useId, useState, type FormEvent } from "react";
import { Drawer } from "../network/Drawer";
import { Button } from "../ui/Button";
import { Input, fieldClasses } from "../ui/Input";
import { useLogApplication } from "../../hooks/usePlatforms";
import { useToast } from "../../hooks/useToast";
import { errorMessage, fieldErrors } from "../../lib/errors";
import { cn } from "../../lib/cn";

/** "I applied on another site": adds it to the Application tracker as Applied. Mount only while open. */
export function LogApplicationDialog({
  platforms,
  defaultPlatform = "",
  defaultTitle = "",
  defaultCompany = "",
  onClose,
}: {
  /** Platform names for the picker. */
  platforms: string[];
  defaultPlatform?: string;
  defaultTitle?: string;
  defaultCompany?: string;
  onClose: () => void;
}) {
  const formId = useId();
  const platformId = useId();
  const [title, setTitle] = useState(defaultTitle);
  const [company, setCompany] = useState(defaultCompany);
  const [platform, setPlatform] = useState(defaultPlatform);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const log = useLogApplication();
  const toast = useToast();
  const server = fieldErrors(log.error);
  const err = (k: string) => errors[k] || server[k];

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!title.trim()) next.title = "Enter the job title.";
    if (!company.trim()) next.company = "Enter the company.";
    setErrors(next);
    if (Object.keys(next).length) return;
    log.mutate(
      { title: title.trim(), company: company.trim(), platform: platform.trim().slice(0, 60) },
      {
        onSuccess: () => {
          toast(`Logged: ${title.trim()} at ${company.trim()}. Track it in Applications.`);
          onClose();
        },
        onError: (error) => toast(errorMessage(error, "Couldn't log the application. Please try again.") ?? "Couldn't log the application.", "error"),
      },
    );
  }

  return (
    <Drawer
      variant="modal"
      title="Log an application"
      description="Applied on another site? Add it to your tracker so follow-ups and stats include it."
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={log.isPending}>
            Save to tracker
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={onSubmit} noValidate className="space-y-4">
        <Input label="Job title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} error={err("title")} autoFocus />
        <Input label="Company" value={company} onChange={(e) => setCompany(e.target.value)} maxLength={120} error={err("company")} />
        <div>
          <label htmlFor={platformId} className="mb-1.5 block text-sm font-medium text-fg">
            Where you applied
          </label>
          <input
            id={platformId}
            list={`${platformId}-list`}
            value={platform}
            onChange={(e) => setPlatform(e.target.value)}
            maxLength={60}
            placeholder="e.g. Naukri"
            className={cn(fieldClasses, "border-border")}
          />
          <datalist id={`${platformId}-list`}>
            {platforms.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
        </div>
      </form>
    </Drawer>
  );
}
