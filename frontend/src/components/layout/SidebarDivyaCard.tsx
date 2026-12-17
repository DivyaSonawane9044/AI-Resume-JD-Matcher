import { MessageCircleHeart } from "lucide-react";
import { Divya } from "../divya/Divya";
import { openDivyaChat } from "../../lib/divyaChat";
import { cn } from "../../lib/cn";

/**
 * "Ask Divya" card at the bottom of the blue sidebar. In the icon rail it shrinks to her avatar.
 * Opens the same floating chat as the bottom-right launcher.
 */
export function SidebarDivyaCard({ rail }: { rail: boolean }) {
  if (rail) {
    return (
      <div className="flex shrink-0 justify-center pb-2">
        <button
          type="button"
          onClick={openDivyaChat}
          title="Ask Divya"
          aria-label="Ask Divya, your career coach"
          className="rounded-full ring-2 ring-white/40 transition-transform duration-150 hover:scale-105 focus-visible:outline-white"
        >
          <Divya size={44} decorative />
        </button>
      </div>
    );
  }

  return (
    <div className="shrink-0 px-3 pb-3">
      <div className="relative overflow-hidden rounded-2xl bg-sidebar-hover p-3 ring-1 ring-white/20">
        <div className="flex items-end gap-3">
          <Divya variant="full" size={72} decorative className="-mb-3 shrink-0" />
          <div className="min-w-0 pb-1">
            <p className="text-sm font-semibold text-sidebar-fg">Hi, I'm Divya</p>
            <p className="text-xs leading-snug text-sidebar-fg-muted">Your AI career coach. Ask me anything.</p>
          </div>
        </div>
        <button
          type="button"
          onClick={openDivyaChat}
          className={cn(
            "mt-3 flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-sidebar-active text-sm font-semibold text-sidebar-active-fg",
            "shadow-card transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-white",
          )}
        >
          <MessageCircleHeart className="h-4 w-4" aria-hidden />
          Ask Divya
        </button>
      </div>
    </div>
  );
}
