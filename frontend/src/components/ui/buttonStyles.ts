import { cn } from "../../lib/cn";

export type Variant = "primary" | "secondary" | "ghost" | "danger" | "brand";
export type Size = "sm" | "md" | "lg" | "icon";

const base =
  "relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium " +
  "transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-out " +
  "active:scale-[0.97] disabled:pointer-events-none disabled:opacity-55 motion-reduce:active:scale-100";

const variants: Record<Variant, string> = {
  primary: "bg-accent text-accent-fg shadow-sm hover:bg-accent-hover hover:shadow-md",
  secondary: "border border-border bg-surface text-fg shadow-sm hover:border-border-strong hover:bg-surface-2",
  ghost: "text-fg-muted hover:bg-surface-2 hover:text-fg",
  danger: "bg-danger text-white hover:opacity-90 dark:text-bg",
  /** Purple → indigo gradient for the page's main call to action. */
  brand: "bg-brand-gradient text-accent-fg shadow-glow hover:brightness-110 hover:shadow-pop",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-3 text-sm",
  md: "h-10 px-4 text-sm",
  lg: "h-12 px-6 text-base",
  icon: "h-10 w-10",
};

/** Shared class string so links (<Link>) can look like buttons too. */
export function buttonClasses({ variant = "primary", size = "md", className }: { variant?: Variant; size?: Size; className?: string } = {}) {
  return cn(base, variants[variant], sizes[size], className);
}

