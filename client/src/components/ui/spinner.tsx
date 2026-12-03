import { cn } from "@/lib/utils";

/** THEME_SPEC §4 Loading / §6.2 Spinner: ring in --line2 with --acc top segment. */
export function Spinner({ className, label = "Loading" }: { className?: string; label?: string }) {
  return (
    <span
      role="status"
      aria-label={label}
      className={cn(
        "inline-block size-4 animate-spin rounded-full border-2 border-line2 border-t-primary",
        className,
      )}
    />
  );
}
