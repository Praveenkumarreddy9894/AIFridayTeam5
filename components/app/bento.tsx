import * as React from "react";
import { cn } from "@/lib/utils";

/** 4-col bento grid (THEME_SPEC §5): 4 cols ≥1200px · 2 cols 768–1199px · 1 col <768px */
export function BentoGrid({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-3.5 auto-rows-[minmax(150px,auto)] md:grid-cols-2 wide:grid-cols-4",
        className
      )}
      {...props}
    />
  );
}

type Span = "1x1" | "2x1" | "2x2" | "4x1";

const spanClass: Record<Span, string> = {
  "1x1": "col-span-1",
  "2x1": "col-span-1 md:col-span-2",
  "2x2": "col-span-1 md:col-span-2 wide:row-span-2",
  "4x1": "col-span-1 md:col-span-2 wide:col-span-4",
};

/** Glass tile. `hero` = the one solid primary tile allowed per grid. */
export function Tile({
  span = "1x1",
  hero = false,
  tag,
  title,
  action,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"section">, "title"> & {
  span?: Span;
  hero?: boolean;
  tag?: string;
  title?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        "flex min-w-0 flex-col gap-3 rounded-2xl p-5",
        hero
          ? "bg-primary text-primary-foreground border border-primary shadow-[inset_0_1px_0_rgba(255,255,255,.35),0_14px_34px_var(--acc-soft)]"
          : "glass",
        spanClass[span],
        className
      )}
      {...props}
    >
      {(tag || title || action) && (
        <header className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {tag && <p className={cn("mono-label", hero && "!text-white/80")}>{tag}</p>}
            {title && <h3 className="text-[15px] font-semibold leading-tight mt-0.5">{title}</h3>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}
