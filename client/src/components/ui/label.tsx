import { forwardRef, type ComponentPropsWithoutRef, type ElementRef } from "react";
import { Label as LabelPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

type LabelProps = ComponentPropsWithoutRef<typeof LabelPrimitive.Root> & { required?: boolean };

/** THEME_SPEC §6.1 Label: 13px 500 --ink2; required asterisk --crit-ink */
export const Label = forwardRef<ElementRef<typeof LabelPrimitive.Root>, LabelProps>(function Label(
  { className, required, children, ...props },
  ref,
) {
  return (
    <LabelPrimitive.Root ref={ref} className={cn("text-[13px] font-medium text-ink2", className)} {...props}>
      {children}
      {required && (
        <span className="ml-0.5 text-crit-ink" aria-hidden>
          *
        </span>
      )}
    </LabelPrimitive.Root>
  );
});
