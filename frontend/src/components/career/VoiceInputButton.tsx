import { Mic, MicOff } from "lucide-react";
import { Button } from "../ui/Button";
import { cn } from "../../lib/cn";

type Props = {
  supported: boolean;
  listening: boolean;
  interim: string;
  error: string | null;
  onToggle: () => void;
  disabled?: boolean;
  statusId: string;
};

/**
 * Mic toggle for dictating an answer. Not rendered at all where the Web Speech API is missing
 * (typing always works). The status line is a polite live region so screen readers hear changes.
 */
export function VoiceInputButton({ supported, listening, interim, error, onToggle, disabled, statusId }: Props) {
  if (!supported) return null;
  const status = error ?? (listening ? (interim ? `Hearing: “${interim}”` : "Listening… speak your answer.") : "");

  return (
    <div className="flex min-w-0 items-center gap-2">
      <Button
        type="button"
        variant={listening ? "primary" : "secondary"}
        size="sm"
        onClick={onToggle}
        disabled={disabled}
        aria-pressed={listening}
        aria-describedby={statusId}
        leftIcon={listening ? <MicOff className="h-4 w-4" aria-hidden /> : <Mic className="h-4 w-4" aria-hidden />}
      >
        {listening ? "Stop dictation" : "Dictate"}
      </Button>
      <p
        id={statusId}
        role="status"
        aria-live="polite"
        className={cn("min-w-0 truncate text-xs", error ? "text-danger" : "text-fg-muted")}
      >
        {listening && !error && (
          <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-danger motion-safe:animate-pulse" aria-hidden />
        )}
        {status}
      </p>
    </div>
  );
}
