import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { Button } from "../ui/Button";
import { cn } from "../../lib/cn";

/**
 * Native modal <dialog> (focus trap, Escape and an inert background for free), shown as a
 * right-hand drawer or a centred modal. Mount it only while open.
 */
export function Drawer({
  title,
  description,
  onClose,
  children,
  footer,
  variant = "drawer",
  className,
}: {
  title: string;
  description?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  variant?: "drawer" | "modal";
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (typeof dialog.showModal === "function" && !dialog.open) dialog.showModal();
    else dialog.setAttribute("open", "");
    return () => {
      if (dialog.open && typeof dialog.close === "function") dialog.close();
    };
  }, []);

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
      className={cn(
        "border border-border bg-surface p-0 text-fg shadow-pop backdrop:bg-fg/40 backdrop:backdrop-blur-sm",
        variant === "drawer"
          ? "ml-auto mr-0 h-dvh max-h-dvh w-full max-w-xl rounded-none sm:rounded-l-card"
          : "m-auto w-[calc(100%-1.5rem)] max-w-lg rounded-card",
        className,
      )}
    >
      <div className={cn("flex flex-col", variant === "drawer" ? "h-full" : "max-h-[85dvh]")}>
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-semibold tracking-tight">
              {title}
            </h2>
            {description && <div className="mt-1 text-sm text-fg-muted">{description}</div>}
          </div>
          <Button variant="ghost" size="icon" aria-label="Close" onClick={onClose} className="-mr-2 shrink-0">
            <X className="h-4 w-4" aria-hidden />
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-border px-5 py-4 sm:px-6">{footer}</div>}
      </div>
    </dialog>
  );
}
