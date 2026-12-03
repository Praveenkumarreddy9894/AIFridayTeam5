import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** THEME_SPEC §5: 4 cols ≥1200px · 2 cols 768–1199px · 1 col <768px; gap 14px; rows ≥150px. */
export function BentoGrid({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "grid auto-rows-[minmax(150px,auto)] grid-cols-1 gap-3.5 md:grid-cols-2 wide:grid-cols-4",
        className,
      )}
      {...props}
    />
  );
}
