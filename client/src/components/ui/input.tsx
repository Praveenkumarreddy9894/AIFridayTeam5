import { forwardRef, type InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** THEME_SPEC §6.1 Input: 40–46px, radius 10, --sunk, --line2 border; focus = --acc border + halo */
export const inputClasses =
  "h-10 w-full min-w-0 rounded-md border border-line2 bg-sunk px-3 text-sm text-foreground placeholder:text-muted-foreground transition-[border-color,box-shadow] duration-150 ease-out focus-visible:border-primary focus-visible:shadow-[0_0_0_3px_var(--acc-soft)] focus-visible:outline-none disabled:cursor-not-allowed disabled:border-dashed disabled:opacity-60 aria-invalid:border-crit";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, type = "text", ...props },
  ref,
) {
  return <input ref={ref} type={type} data-slot="input" className={cn(inputClasses, className)} {...props} />;
});
