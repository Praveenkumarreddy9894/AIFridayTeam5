import { forwardRef, type InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** THEME_SPEC §6.1 Checkbox: native 18×18 with accent-color --acc (works with react-hook-form register). */
export const Checkbox = forwardRef<HTMLInputElement, Omit<InputHTMLAttributes<HTMLInputElement>, "type">>(
  function Checkbox({ className, ...props }, ref) {
    return (
      <input
        ref={ref}
        type="checkbox"
        className={cn(
          "size-[18px] shrink-0 cursor-pointer accent-primary disabled:cursor-not-allowed",
          className,
        )}
        {...props}
      />
    );
  },
);
