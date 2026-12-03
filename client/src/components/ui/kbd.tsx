import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** THEME_SPEC §6.1 Kbd: Geist Mono 12px, --raise bg, 1px --line2 border with 2px bottom, radius 6, padding 2×6. */
export function Kbd({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return (
    <kbd
      className={cn(
        "inline-flex items-center rounded-[6px] border border-b-2 border-line2 bg-raise px-1.5 py-0.5 font-mono text-xs text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}
