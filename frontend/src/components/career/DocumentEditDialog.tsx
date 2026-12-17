import { useId, useState, type FormEvent } from "react";
import { Button } from "../ui/Button";
import { Input, fieldClasses } from "../ui/Input";
import { FormAlert } from "../ui/Alert";
import { VaultModal } from "./VaultDialogs";
import { CATEGORY_LABELS } from "../../lib/career/documents";
import { cn } from "../../lib/cn";
import { ApiError } from "../../lib/api";
import { useUpdateDocument } from "../../hooks/career/useDocuments";
import { DOCUMENT_CATEGORIES, DOCUMENT_LIMITS, type DocumentCategory, type VaultDocument } from "../../types/career/documents";

/** Rename a document and change its category, notes or expiry date. */
export function DocumentEditDialog({ doc, onClose, onSaved }: { doc: VaultDocument; onClose: () => void; onSaved?: () => void }) {
  const update = useUpdateDocument();
  const [name, setName] = useState(doc.name);
  const [category, setCategory] = useState<DocumentCategory>(doc.category);
  const [notes, setNotes] = useState(doc.notes);
  const [expiresAt, setExpiresAt] = useState(doc.expiresAt ? doc.expiresAt.slice(0, 10) : "");
  const [error, setError] = useState<string | null>(null);
  const catId = useId();
  const notesId = useId();

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("Give the document a name.");
    update.mutate(
      { id: doc.id, patch: { name: name.trim(), category, notes, expiresAt: expiresAt || null } },
      {
        onSuccess: () => {
          onSaved?.();
          onClose();
        },
        onError: (err) => setError(err instanceof ApiError ? err.message : "Couldn't save. Please try again."),
      },
    );
  }

  return (
    <VaultModal title="Edit document" onClose={onClose} className="max-w-lg">
      <form onSubmit={submit} className="space-y-4 p-5" noValidate>
        <FormAlert message={error} />
        <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} maxLength={DOCUMENT_LIMITS.name} required hint="The file type stays the same." />
        <div>
          <label htmlFor={catId} className="mb-1.5 block text-sm font-medium text-fg">
            Category
          </label>
          <select id={catId} value={category} onChange={(e) => setCategory(e.target.value as DocumentCategory)} className={cn(fieldClasses, "border-border")}>
            {DOCUMENT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
        </div>
        <Input label="Expires on (optional)" type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
        <div>
          <label htmlFor={notesId} className="mb-1.5 block text-sm font-medium text-fg">
            Notes (optional)
          </label>
          <textarea
            id={notesId}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={DOCUMENT_LIMITS.notes}
            rows={3}
            className={cn(fieldClasses, "border-border")}
          />
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={update.isPending}>
            Save
          </Button>
        </div>
      </form>
    </VaultModal>
  );
}
