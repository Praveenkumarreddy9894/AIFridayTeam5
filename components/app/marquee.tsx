"use client";

import * as React from "react";
import { Pause, Play } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Infinite horizontal marquee.
 * - Content is rendered twice; the track slides -50% so the loop is seamless.
 * - Pauses on hover / keyboard focus, and has an explicit pause button (WCAG 2.2.2).
 * - Under prefers-reduced-motion it stops and becomes horizontally scrollable.
 */
export function Marquee({
  label,
  items,
  duration = 40,
  reverse = false,
  className,
  itemClassName,
}: {
  /** Accessible name for the region, e.g. "Announcements" */
  label: string;
  items: React.ReactNode[];
  /** Seconds for one full loop */
  duration?: number;
  reverse?: boolean;
  className?: string;
  itemClassName?: string;
}) {
  const [paused, setPaused] = React.useState(false);

  const group = (hidden: boolean) => (
    <ul className="flex shrink-0 items-center gap-8 pr-8" aria-hidden={hidden || undefined}>
      {items.map((item, i) => (
        <li key={i} className={cn("flex shrink-0 items-center gap-2 whitespace-nowrap", itemClassName)}>
          {item}
        </li>
      ))}
    </ul>
  );

  return (
    <div
      role="region"
      aria-label={label}
      data-paused={paused}
      className={cn("marquee flex items-center gap-2", className)}
    >
      <div className="marquee-viewport min-w-0 flex-1">
        <div
          className="marquee-track"
          style={{ "--marquee-duration": `${duration}s`, animationDirection: reverse ? "reverse" : undefined } as React.CSSProperties}
        >
          {group(false)}
          {group(true)}
        </div>
      </div>
      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        aria-pressed={paused}
        aria-label={paused ? `Play ${label.toLowerCase()} ticker` : `Pause ${label.toLowerCase()} ticker`}
        className="marquee-toggle grid size-7 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-raise hover:text-foreground"
      >
        {paused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
      </button>
    </div>
  );
}
