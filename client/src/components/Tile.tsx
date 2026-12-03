import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export type TileSpan = "1x1" | "2x1" | "2x2" | "4x1";

const spanClass: Record<TileSpan, string> = {
  "1x1": "col-span-1",
  "2x1": "col-span-1 md:col-span-2",
  "2x2": "col-span-1 md:col-span-2 wide:row-span-2",
  "4x1": "col-span-1 md:col-span-2 wide:col-span-4",
};

type TileProps = Omit<HTMLAttributes<HTMLElement>, "title"> & {
  span?: TileSpan;
  /** The one solid primary tile allowed per grid (§5). */
  hero?: boolean;
  /** Mono uppercase tag above the title. */
  tag?: string;
  /** Rendered as h2 (pages own the h1) with the §2.4 H3 tile-title look. */
  title?: ReactNode;
  action?: ReactNode;
};

/** THEME_SPEC §5 tile: glass (or hero) surface, radius 20, padding 20. */
export function Tile({
  span = "1x1",
  hero = false,
  tag,
  title,
  action,
  className,
  children,
  ...props
}: TileProps) {
  return (
    <section
      className={cn(
        "flex min-w-0 flex-col gap-3 rounded-2xl p-5",
        hero
          ? "border border-primary bg-primary text-primary-foreground shadow-[inset_0_1px_0_rgba(255,255,255,.35),0_14px_34px_var(--acc-soft)]"
          : "glass",
        spanClass[span],
        className,
      )}
      {...props}
    >
      {(tag || title || action) && (
        <header className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {tag && <p className={cn("mono-label", hero && "!text-primary-foreground")}>{tag}</p>}
            {title && <h2 className="mt-0.5 text-[15px] font-semibold leading-tight">{title}</h2>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}
