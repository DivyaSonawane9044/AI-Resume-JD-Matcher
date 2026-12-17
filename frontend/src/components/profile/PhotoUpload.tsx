import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, Trash2, ZoomIn } from "lucide-react";
import { Button } from "../ui/Button";
import { useDeletePhoto, useUploadPhoto } from "../../hooks/useProfile";
import { useToast } from "../../hooks/useToast";
import { errorMessage } from "../../lib/errors";
import { durations, ease } from "../../lib/motion";
import { cropToBlob, drawCenterCrop, PHOTO_ACCEPT, validatePhotoFile } from "../../lib/profilePhoto";

const PREVIEW = 224;

/**
 * Circular profile photo with upload, centre-square crop (zoom slider, drawn on a canvas) and remove.
 * The cropped image is re-encoded as a 512×512 JPEG before upload, so it's always well under 1 MB.
 */
export function PhotoUpload({ photo, name }: { photo: string | null; name: string }) {
  const inputId = useId();
  const zoomId = useId();
  const toast = useToast();
  const upload = useUploadPhoto();
  const del = useDeletePhoto();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (img && canvas && ctx) drawCenterCrop(ctx, img, canvas.width, zoom);
  }, [img, zoom]);

  function pick(file: File | undefined) {
    if (!file) return;
    const problem = validatePhotoFile(file);
    setError(problem);
    if (problem) return;
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      setZoom(1);
      setImg(image);
      URL.revokeObjectURL(url);
    };
    image.onerror = () => {
      setError("We couldn't open that image. Try a different file.");
      URL.revokeObjectURL(url);
    };
    image.src = url;
  }

  async function save() {
    if (!img) return;
    try {
      const blob = await cropToBlob(img, zoom);
      await upload.mutateAsync(blob);
      setImg(null);
      toast("Photo updated");
    } catch (err) {
      setError(errorMessage(err, "We couldn't save that photo. Please try again."));
    }
  }

  function remove() {
    setError(null);
    del.mutate(undefined, {
      onSuccess: () => toast("Photo removed"),
      onError: (err) => setError(errorMessage(err)),
    });
  }

  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
      <AnimatePresence mode="wait" initial={false}>
        {img ? (
          <motion.div
            key="crop"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: durations.base, ease }}
            className="flex flex-col items-center gap-3"
          >
            <canvas
              ref={canvasRef}
              width={PREVIEW * 2}
              height={PREVIEW * 2}
              style={{ width: PREVIEW, height: PREVIEW }}
              className="max-w-full rounded-full border border-border bg-surface-2"
              role="img"
              aria-label="Cropped photo preview"
            />
            <div className="flex w-full items-center gap-2">
              <ZoomIn className="h-4 w-4 shrink-0 text-fg-muted" aria-hidden />
              <label htmlFor={zoomId} className="sr-only">
                Zoom
              </label>
              <input
                id={zoomId}
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </div>
          </motion.div>
        ) : (
          <motion.div key="preview" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: durations.fast }}>
            {photo ? (
              <img src={photo} alt="Your profile photo" className="h-24 w-24 rounded-full border border-border object-cover" />
            ) : (
              <span
                aria-hidden
                className="flex h-24 w-24 items-center justify-center rounded-full border border-dashed border-border-strong bg-surface-2 text-2xl font-semibold text-fg-muted"
              >
                {initials}
              </span>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex-1 space-y-2">
        <p className="text-sm font-medium text-fg">Profile photo</p>
        <p className="text-sm text-fg-muted">Optional. PNG, JPEG or WebP. We crop it to a square.</p>
        <input
          id={inputId}
          type="file"
          accept={PHOTO_ACCEPT}
          className="peer sr-only"
          onChange={(e) => {
            pick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <div className="flex flex-wrap gap-2">
          {img ? (
            <>
              <Button size="sm" onClick={save} loading={upload.isPending}>
                Save photo
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setImg(null)} disabled={upload.isPending}>
                Cancel
              </Button>
            </>
          ) : (
            <>
              <label
                htmlFor={inputId}
                className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-fg shadow-sm transition-colors hover:border-border-strong hover:bg-surface-2 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring"
              >
                <Camera className="h-4 w-4" aria-hidden />
                {photo ? "Change photo" : "Upload photo"}
              </label>
              {photo && (
                <Button size="sm" variant="ghost" onClick={remove} loading={del.isPending} leftIcon={<Trash2 className="h-4 w-4" aria-hidden />}>
                  Remove
                </Button>
              )}
            </>
          )}
        </div>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
