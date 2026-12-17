import { useState, type FormEvent } from "react";
import { BookmarkPlus, Trash2 } from "lucide-react";
import { Button } from "../ui/Button";
import { fieldClasses } from "../ui/Input";
import { useCreateSavedSearch, useDeleteSavedSearch, useSavedSearches } from "../../hooks/useJobs";
import { useToast } from "../../hooks/useToast";
import { errorMessage } from "../../lib/errors";
import { cn } from "../../lib/cn";
import type { JobFilters } from "../../types/jobs";

/** Save the current filters under a name; re-apply or delete saved ones. */
export function SavedSearches({ filters, onApply, canSave }: { filters: JobFilters; onApply: (f: JobFilters) => void; canSave: boolean }) {
  const { data: searches } = useSavedSearches();
  const create = useCreateSavedSearch();
  const del = useDeleteSavedSearch();
  const toast = useToast();
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    create.mutate(
      { name: name.trim(), filters },
      {
        onSuccess: () => {
          toast("Search saved");
          setNaming(false);
          setName("");
        },
        onError: (err) => toast(errorMessage(err) ?? "Couldn't save the search.", "error"),
      },
    );
  }

  return (
    <div className="space-y-3">
      {naming ? (
        <form onSubmit={submit} className="flex gap-2">
          <label htmlFor="saved-search-name" className="sr-only">
            Name this search
          </label>
          <input
            id="saved-search-name"
            autoFocus
            value={name}
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Remote React roles"
            className={cn(fieldClasses, "border-border py-2")}
          />
          <Button type="submit" size="sm" loading={create.isPending} className="h-auto">
            Save
          </Button>
          <Button type="button" variant="ghost" size="sm" className="h-auto" onClick={() => setNaming(false)}>
            Cancel
          </Button>
        </form>
      ) : (
        <Button
          variant="secondary"
          size="sm"
          className="w-full"
          disabled={!canSave}
          title={canSave ? undefined : "Choose some filters first"}
          onClick={() => setNaming(true)}
          leftIcon={<BookmarkPlus className="h-4 w-4" aria-hidden />}
        >
          Save this search
        </Button>
      )}

      {!!searches?.length && (
        <div>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-fg-subtle">Saved searches</p>
          <ul className="space-y-1">
            {searches.map((s) => (
              <li key={s.id} className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onApply(s.filters)}
                  className="min-w-0 flex-1 truncate rounded-md px-1.5 py-1 text-left text-sm text-accent-text hover:bg-surface-2"
                >
                  {s.name}
                </button>
                <button
                  type="button"
                  aria-label={`Delete saved search ${s.name}`}
                  onClick={() => del.mutate(s.id, { onError: () => toast("Couldn't delete it. Please try again.", "error") })}
                  className="rounded-md p-1.5 text-fg-subtle hover:bg-surface-2 hover:text-danger"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
