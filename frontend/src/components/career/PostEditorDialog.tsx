import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { Button } from "../ui/Button";
import { FormAlert } from "../ui/Alert";
import { Input } from "../ui/Input";
import { TextArea } from "./TextArea";
import { TagChips } from "./TagChips";
import { Markdown } from "../chat/Markdown";
import { errorMessage, fieldErrors } from "../../lib/errors";
import { COMMUNITY_LIMITS as L, COMMUNITY_TAGS, type CommunityPost, type CommunityTag, type PostInput } from "../../types/career/community";

/**
 * New post / edit post in a native modal <dialog>, with a live preview rendered by the same safe
 * <Markdown> component the post page uses. Mount it only while open.
 */
export function PostEditorDialog({
  post,
  onClose,
  onSubmit,
  pending,
  error,
}: {
  post?: CommunityPost;
  onClose: () => void;
  onSubmit: (input: PostInput) => void;
  pending: boolean;
  error: unknown;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [title, setTitle] = useState(post?.title ?? "");
  const [body, setBody] = useState(post?.body ?? "");
  const [tags, setTags] = useState<CommunityTag[]>(post?.tags ?? []);
  const errors = fieldErrors(error);
  const editing = !!post;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (typeof dialog.showModal === "function" && !dialog.open) dialog.showModal();
    else dialog.setAttribute("open", "");
    return () => {
      if (dialog.open && typeof dialog.close === "function") dialog.close();
    };
  }, []);

  function toggleTag(t: CommunityTag | null) {
    if (!t) return;
    setTags((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : cur.length >= L.tagsMax ? cur : [...cur, t]));
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    onSubmit({ title: title.trim(), body: body.trim(), tags });
  }

  const tooShort = title.trim().length < L.titleMin || body.trim().length < L.bodyMin;

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="m-auto w-[calc(100%-1.5rem)] max-w-3xl rounded-card border border-border bg-surface p-0 text-fg shadow-pop backdrop:bg-fg/40 backdrop:backdrop-blur-sm"
    >
      <form onSubmit={submit} noValidate className="max-h-[88dvh] overflow-y-auto p-5 sm:p-6">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 id={titleId} className="text-lg font-semibold tracking-tight">
              {editing ? "Edit your post" : "Start a discussion"}
            </h2>
            <p className="mt-1 text-sm text-fg-muted">Be kind and specific. Don't share phone numbers, emails or other personal details.</p>
          </div>
          <Button variant="ghost" size="icon" aria-label="Close" onClick={onClose} className="-mr-2 -mt-2">
            <X className="h-4 w-4" aria-hidden />
          </Button>
        </div>

        <FormAlert message={error ? errorMessage(error) : null} />

        <div className="grid gap-5 lg:grid-cols-2">
          <div className="min-w-0 space-y-4">
            <Input
              label="Title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              error={errors.title}
              maxLength={L.titleMax}
              placeholder="How do I explain a 1-year gap in interviews?"
              hint={`${title.trim().length} / ${L.titleMax}`}
              autoFocus
            />
            <TextArea
              id={`${titleId}-body`}
              label="Details"
              value={body}
              onChange={setBody}
              rows={8}
              max={L.bodyMax}
              error={errors.body}
              help="Supports **bold**, - bullet lists and 1. numbered lists."
            />
            <div>
              <p className="mb-2 text-sm font-medium text-fg" id={`${titleId}-tags`}>
                Tags <span className="font-normal text-fg-muted">(up to {L.tagsMax})</span>
              </p>
              <TagChips
                tags={COMMUNITY_TAGS}
                selected={tags}
                onToggle={toggleTag}
                label="Post tags"
                disabledTags={tags.length >= L.tagsMax ? COMMUNITY_TAGS : []}
              />
              {errors.tags && <p className="mt-1.5 text-sm text-danger">{errors.tags}</p>}
            </div>
          </div>

          <section aria-label="Preview" className="min-w-0 rounded-card border border-dashed border-border-strong bg-surface-2 p-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-fg-subtle">Preview</p>
            <h3 className="break-words text-base font-semibold text-fg">{title.trim() || "Your title"}</h3>
            <div className="mt-2 break-words text-sm text-fg">
              {body.trim() ? <Markdown text={body} /> : <p className="text-fg-subtle">Your post will look like this.</p>}
            </div>
          </section>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={pending} disabled={tooShort}>
            {editing ? "Save changes" : "Post"}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
