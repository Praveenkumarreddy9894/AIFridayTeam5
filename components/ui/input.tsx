import * as React from "react";
import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-10 w-full min-w-0 rounded-[10px] border border-input bg-sunk px-3 text-sm text-foreground placeholder:text-muted-foreground transition-[border-color,box-shadow] duration-150 outline-none",
        "focus-visible:border-primary focus-visible:shadow-[0_0_0_3px_var(--acc-soft)] focus-visible:outline-none",
        "disabled:cursor-not-allowed disabled:opacity-50 disabled:border-dashed",
        "aria-invalid:border-crit",
        className
      )}
      {...props}
    />
  );
}

export { Input };
