import { useState, type KeyboardEvent, type PointerEvent } from "react";
import type { GoalPath, PathPoint } from "@app/shared";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn, formatINR, formatINRCompact } from "@/lib/utils";

/** Round up to 1 / 2 / 2.5 / 5 × 10^k so axis ticks land on readable numbers. */
function niceStep(raw: number): number {
  const power = 10 ** Math.floor(Math.log10(raw));
  const unit = raw / power;
  const nice = unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 2.5 ? 2.5 : unit <= 5 ? 5 : 10;
  return nice * power;
}

const yearLabel = (year: number) => (year === 0 ? "Now" : Number.isInteger(year) ? `Y${year}` : "Goal");
const longYearLabel = (year: number) =>
  year === 0 ? "Today" : Number.isInteger(year) ? `Year ${year}` : "Goal date";

type Series = {
  key: "current" | "withMonthly" | "withLumpSum";
  label: string;
  stroke: string;
  bg: string;
};

/** Validated dataviz slots (violet, aqua, orange) from globals.css; never the FD/MF/RD product colours. */
const SERIES: Series[] = [
  { key: "current", label: "Current path", stroke: "stroke-plan-current", bg: "bg-plan-current" },
  {
    key: "withMonthly",
    label: "With extra each month",
    stroke: "stroke-plan-monthly",
    bg: "bg-plan-monthly",
  },
  { key: "withLumpSum", label: "With one-time top-up", stroke: "stroke-plan-lump", bg: "bg-plan-lump" },
];

const value = (p: PathPoint, key: Series["key"]) => p[key];

/** What a screen reader announces for one point of the path. */
const describe = (p: PathPoint | undefined) =>
  p
    ? [
        `${longYearLabel(p.year)}: current path ${formatINR(p.current)}`,
        p.withMonthly === null ? "" : `with extra each month ${formatINR(p.withMonthly)}`,
        p.withLumpSum === null ? "" : `with one-time top-up ${formatINR(p.withLumpSum)}`,
        `range ${formatINR(p.adverse)} to ${formatINR(p.favourable)}`,
      ]
        .filter(Boolean)
        .join(", ")
    : "";

/**
 * The goal's path to its target: the current holdings (central line + adverse–favourable band) and,
 * when there is a gap, the two illustrative ways to close it, against the target line.
 * Lines are SVG stretched to the plot (non-scaling 2px strokes); all text is HTML so it stays legible.
 * Hover or arrow keys move a crosshair with a tooltip; the same numbers are in a table.
 */
export function GoalPathChart({ path, goalName }: { path: GoalPath; goalName: string }) {
  const { points } = path;
  const last = points.length - 1;
  const [active, setActive] = useState<number | null>(null);
  const series = SERIES.filter((s) => points.some((p) => value(p, s.key) !== null));

  const peak = Math.max(
    path.target,
    ...points.flatMap((p) => [p.favourable, p.withMonthly ?? 0, p.withLumpSum ?? 0]),
  );
  const step = niceStep(peak / 4);
  const max = Math.ceil((peak * 1.06) / step) * step;
  const ticks = Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step);
  const maxYear = points[last]?.year ?? 1;
  const x = (year: number) => (year / maxYear) * 1000;
  const y = (v: number) => 1000 - (v / max) * 1000;
  const pct = (v: number) => `${(v / max) * 100}%`;
  const line = (key: Series["key"]) =>
    points.flatMap((p) => {
      const v = value(p, key);
      return v === null ? [] : [`${x(p.year)},${y(v)}`];
    });
  const band = [
    ...points.map((p) => `${x(p.year)},${y(p.favourable)}`),
    ...[...points].reverse().map((p) => `${x(p.year)},${y(p.adverse)}`),
  ].join(" ");
  const labelEvery = Math.ceil(points.length / 11);

  const nearest = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const year = ((e.clientX - box.left) / Math.max(1, box.width)) * maxYear;
    let best = 0;
    points.forEach((p, i) => {
      if (Math.abs(p.year - year) < Math.abs((points[best]?.year ?? 0) - year)) best = i;
    });
    setActive(best);
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const move = { ArrowRight: 1, ArrowLeft: -1, Home: -Infinity, End: Infinity }[e.key];
    if (move === undefined) return;
    e.preventDefault();
    setActive((i) => Math.min(last, Math.max(0, (i ?? last) + move)));
  };
  const point = active === null ? undefined : points[active];
  const end = points[last];

  return (
    <figure className="flex min-w-0 flex-col gap-3" aria-labelledby="goal-path-caption">
      <figcaption id="goal-path-caption" className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold">Path to your target: {goalName}</span>
        <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink2" aria-label="Chart legend">
          {series.map((s) => (
            <li key={s.key} className="flex items-center gap-1.5">
              <span aria-hidden className={cn("h-0.5 w-4 rounded-full", s.bg)} />
              {s.label}
            </li>
          ))}
          <li className="flex items-center gap-1.5">
            <span aria-hidden className="h-2.5 w-4 rounded-sm bg-plan-current/15" />
            Adverse–favourable range
          </li>
          <li className="flex items-center gap-1.5">
            <span aria-hidden className="w-4 border-t-2 border-dashed border-foreground" />
            Target
          </li>
        </ul>
      </figcaption>

      <div className="flex gap-2">
        {/* Y axis */}
        <div aria-hidden className="relative h-64 w-11 shrink-0">
          {ticks.map((t) => (
            <span
              key={t}
              className="absolute right-0 translate-y-1/2 font-mono text-[11px] text-muted-foreground"
              style={{ bottom: pct(t) }}
            >
              {formatINRCompact(t)}
            </span>
          ))}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div
            role="slider"
            tabIndex={0}
            aria-label={`Path to ${formatINR(path.target)}. Use the arrow keys to read each year.`}
            aria-valuemin={0}
            aria-valuemax={last}
            aria-valuenow={active ?? last}
            aria-valuetext={describe(points[active ?? last])}
            className="relative h-64 touch-none rounded-sm outline-none focus-visible:shadow-[0_0_0_3px_var(--acc-soft)]"
            onPointerMove={nearest}
            onPointerLeave={() => setActive(null)}
            onFocus={() => setActive((i) => i ?? last)}
            onBlur={() => setActive(null)}
            onKeyDown={onKey}
          >
            {ticks.map((t) => (
              <span
                key={t}
                aria-hidden
                className={cn("absolute inset-x-0 border-t", t === 0 ? "border-line2" : "border-line")}
                style={{ bottom: pct(t) }}
              />
            ))}

            <svg
              aria-hidden
              viewBox="0 0 1000 1000"
              preserveAspectRatio="none"
              className="absolute inset-0 size-full overflow-visible"
            >
              <polygon points={band} className="fill-plan-current opacity-15" />
              {series.map((s) => (
                <polyline
                  key={s.key}
                  points={line(s.key).join(" ")}
                  fill="none"
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                  className={s.stroke}
                />
              ))}
            </svg>

            {/* Target reference line, drawn over the paths so it is never hidden. */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-foreground"
              style={{ bottom: pct(path.target) }}
            >
              <span className="absolute -top-6 left-1 rounded-md border border-line2 bg-raise px-1.5 py-0.5 font-mono text-[11px] font-semibold text-foreground backdrop-blur">
                Target {formatINRCompact(path.target)}
              </span>
            </div>

            {/* End markers (8px+, 2px surface ring) and the current path's end value. */}
            {end &&
              series.map((s) => {
                const v = value(end, s.key);
                return v === null ? null : (
                  <span
                    key={s.key}
                    aria-hidden
                    className={cn(
                      "pointer-events-none absolute right-0 size-2.5 translate-x-1/2 translate-y-1/2 rounded-full ring-2 ring-background",
                      s.bg,
                    )}
                    style={{ bottom: pct(v) }}
                  />
                );
              })}
            {end && (
              <span
                aria-hidden
                className="pointer-events-none absolute right-3 translate-y-1/2 rounded-md bg-raise px-1.5 py-0.5 font-mono text-[11px] font-semibold text-foreground"
                style={{ bottom: `calc(${pct(end.current)} - ${end.current < path.target ? 12 : -12}px)` }}
              >
                Current {formatINRCompact(end.current)}
              </span>
            )}

            {point && active !== null && (
              <>
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-y-0 border-l border-line2"
                  style={{ left: `${(point.year / maxYear) * 100}%` }}
                />
                <div
                  role="status"
                  className={cn(
                    "glass-pop pointer-events-none absolute top-2 z-10 flex w-64 flex-col gap-1 rounded-lg p-2.5 text-xs",
                    point.year / maxYear > 0.5 ? "-translate-x-[calc(100%+8px)]" : "translate-x-2",
                  )}
                  style={{ left: `${(point.year / maxYear) * 100}%` }}
                >
                  <span className="text-muted-foreground">{longYearLabel(point.year)}</span>
                  {series.map((s) => {
                    const v = value(point, s.key);
                    return v === null ? null : (
                      <span key={s.key} className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-muted-foreground">
                          <span aria-hidden className={cn("h-0.5 w-3 rounded-full", s.bg)} />
                          {s.label}
                        </span>
                        <span className="font-mono font-semibold text-foreground">{formatINR(v)}</span>
                      </span>
                    );
                  })}
                  <span className="flex justify-between gap-2 text-muted-foreground">
                    Range
                    <span className="font-mono text-foreground">
                      {formatINRCompact(point.adverse)}–{formatINRCompact(point.favourable)}
                    </span>
                  </span>
                  <span className="flex justify-between gap-2 border-t border-line2 pt-1 text-muted-foreground">
                    Target{" "}
                    <span className="font-mono font-semibold text-foreground">{formatINR(path.target)}</span>
                  </span>
                </div>
              </>
            )}
          </div>

          <div aria-hidden className="relative h-4">
            {points.map((p, i) =>
              i % labelEvery === 0 || i === last ? (
                <span
                  key={p.year}
                  className={cn(
                    "absolute font-mono text-[11px] text-muted-foreground",
                    i === 0 ? "" : i === last ? "-translate-x-full" : "-translate-x-1/2",
                  )}
                  style={{ left: `${(p.year / maxYear) * 100}%` }}
                >
                  {yearLabel(p.year)}
                </span>
              ) : null,
            )}
          </div>
        </div>
      </div>

      <details className="rounded-lg border border-line2 bg-sunk">
        <summary className="cursor-pointer rounded-lg px-3 py-2 text-xs font-medium text-ink2">
          Show the path as a table
        </summary>
        <div className="px-3 pb-3">
          <Table>
            <caption className="sr-only">Path to a target of {formatINR(path.target)}, by year</caption>
            <TableHeader>
              <TableRow>
                <TableHead>Year</TableHead>
                {series.map((s) => (
                  <TableHead key={s.key} className="text-right">
                    {s.label}
                  </TableHead>
                ))}
                <TableHead className="text-right">Adverse</TableHead>
                <TableHead className="text-right">Favourable</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {points.map((p) => (
                <TableRow key={p.year}>
                  <TableCell className="font-mono">{longYearLabel(p.year)}</TableCell>
                  {series.map((s) => (
                    <TableCell key={s.key} className="text-right font-mono">
                      {formatINR(value(p, s.key) ?? 0)}
                    </TableCell>
                  ))}
                  <TableCell className="text-right font-mono">{formatINR(p.adverse)}</TableCell>
                  <TableCell className="text-right font-mono">{formatINR(p.favourable)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </details>
    </figure>
  );
}
