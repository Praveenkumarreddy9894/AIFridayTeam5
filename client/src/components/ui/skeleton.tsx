import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** THEME_SPEC §6.2 Skeleton: --raise blocks; lines radius 6 (use rounded-lg for 12px cards, rounded-full for circles). Decorative. */
export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div aria-hidden className={cn("animate-pulse rounded-[6px] bg-raise", className)} {...props} />;
}
