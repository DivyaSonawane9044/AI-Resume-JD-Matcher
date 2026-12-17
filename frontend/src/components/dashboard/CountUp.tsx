import { useCountUp } from "./useCountUp";

/** A number that counts up. Screen readers get the final value only, not every frame. */
export function CountUp({ value, suffix, className }: { value: number; suffix?: string; className?: string }) {
  const shown = useCountUp(value);
  return (
    <span className={className}>
      <span aria-hidden data-testid="count-up">
        {shown}
        {suffix}
      </span>
      <span className="sr-only">
        {value}
        {suffix}
      </span>
    </span>
  );
}
