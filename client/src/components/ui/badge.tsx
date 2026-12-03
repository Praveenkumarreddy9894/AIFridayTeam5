import type { HTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/** THEME_SPEC §6.2 Badge: pill 12px, padding 3×10. Pair status colour with text/icon (§9). */
const badgeVariants = cva(
  "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-[3px] text-xs font-medium [&_svg]:size-3",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground",
        secondary: "border border-line2 bg-raise text-foreground",
        outline: "border border-line2 text-foreground",
        ai: "bg-acc-soft text-acc-ink",
        success: "bg-ok-soft text-ok-ink",
        warning: "bg-warn-soft text-warn-ink",
        danger: "bg-crit-soft text-crit-ink",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export function Badge({
  className,
  variant,
  ...props
}: HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}
