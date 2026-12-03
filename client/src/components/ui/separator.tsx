import type { ComponentPropsWithoutRef } from "react";
import { Separator as SeparatorPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

/** THEME_SPEC §6.2 Separator: 1px --line horizontal; vertical 1×16 --line2. */
export function Separator({
  className,
  orientation = "horizontal",
  decorative = true,
  ...props
}: ComponentPropsWithoutRef<typeof SeparatorPrimitive.Root>) {
  return (
    <SeparatorPrimitive.Root
      decorative={decorative}
      orientation={orientation}
      className={cn(
        "shrink-0",
        orientation === "horizontal" ? "h-px w-full bg-line" : "h-4 w-px bg-line2",
        className,
      )}
      {...props}
    />
  );
}
