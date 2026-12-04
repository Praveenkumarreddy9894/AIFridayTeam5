import type { GoalPlan, ProjectionPoint } from "@/lib/goalPlanner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn, formatINR, formatINRCompact } from "@/lib/utils";
import { PRODUCTS, SERIES_BG } from "@/portfolio/samplePortfolio";

/** Stack order from the baseline up: FD, MF, RD (keeps the red and amber series apart). */
const STACK = ["fd", "mf", "rd"] as const;

/** Round up to 1 / 2 / 2.5 / 5 × 10^k so axis ticks land on readable numbers. */
function niceStep(raw: number): number {
  const power = 10 ** Math.floor(Math.log10(raw));
  const unit = raw / power;
  const nice = unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 2.5 ? 2.5 : unit <= 5 ? 5 : 10;
  return nice * power;
}

const yearLabel = (year: number) => (year === 0 ? "Now" : `Y${year}`);

/**
 * Projected value of today's holdings, year by year, as stacked columns against the goal line.
 * Built from HTML boxes (not a scaled SVG) so the text stays legible at any width. The plot is a
 * visual summary; the same numbers are available as a table for screen readers and keyboard users.
 */
export function ProjectionChart({ plan }: { plan: GoalPlan }) {
  const peak = Math.max(plan.goal, ...plan.timeline.map((p) => p.total));
  const step = niceStep(peak / 4);
  const max = Math.ceil((peak * 1.08) / step) * step;
  const ticks = Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step);
  const toPct = (value: number) => (value / max) * 100;
  const labelEvery = Math.ceil(plan.timeline.length / 11);
  const last = plan.timeline.length - 1;

  return (
    <figure className="flex min-w-0 flex-col gap-3" aria-labelledby="projection-caption">
      <figcaption id="projection-caption" className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold">Projected value of your current investments</span>
        <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink2" aria-label="Chart legend">
          {PRODUCTS.map((p) => (
            <li key={p.key} className="flex items-center gap-1.5">
              <span aria-hidden className={cn("size-2.5 rounded-sm", SERIES_BG[p.key])} />
              {p.short}
            </li>
          ))}
          <li className="flex items-center gap-1.5">
            <span aria-hidden className="w-4 border-t-2 border-dashed border-foreground" />
            Goal
          </li>
        </ul>
      </figcaption>

      <div aria-hidden className="flex gap-2">
        {/* Y axis */}
        <div className="relative h-60 w-11 shrink-0">
          {ticks.map((t) => (
            <span
              key={t}
              className="absolute right-0 translate-y-1/2 font-mono text-[11px] text-muted-foreground"
              style={{ bottom: `${toPct(t)}%` }}
            >
              {formatINRCompact(t)}
            </span>
          ))}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="relative h-60">
            {ticks.map((t) => (
              <span
                key={t}
                className={cn("absolute inset-x-0 border-t", t === 0 ? "border-line2" : "border-line")}
                style={{ bottom: `${toPct(t)}%` }}
              />
            ))}

            <div className="absolute inset-0 flex items-end justify-around gap-1 px-1">
              {plan.timeline.map((point, i) => (
                <Column
                  key={point.year}
                  point={point}
                  heightPct={toPct(point.total)}
                  align={i < 2 ? "start" : i > last - 2 ? "end" : "center"}
                  label={i === last ? formatINRCompact(point.total) : undefined}
                />
              ))}
            </div>

            {/* Goal line, drawn over the columns so it is never hidden. */}
            <div
              className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-foreground"
              style={{ bottom: `${toPct(plan.goal)}%` }}
            >
              <span className="absolute -top-6 left-1 rounded-md border border-line2 bg-raise px-1.5 py-0.5 font-mono text-[11px] font-semibold text-foreground backdrop-blur">
                Goal {formatINRCompact(plan.goal)}
              </span>
            </div>
          </div>

          <div className="flex justify-around gap-1 px-1">
            {plan.timeline.map((point, i) => (
              <span
                key={point.year}
                className="w-0 flex-1 text-center font-mono text-[11px] text-muted-foreground"
              >
                {i % labelEvery === 0 || i === last ? yearLabel(point.year) : ""}
              </span>
            ))}
          </div>
        </div>
      </div>

      <details className="rounded-lg border border-line2 bg-sunk">
        <summary className="cursor-pointer rounded-lg px-3 py-2 text-xs font-medium text-ink2">
          Show the numbers as a table
        </summary>
        <div className="px-3 pb-3">
          <Table>
            <caption className="sr-only">
              Projected value by year against a goal of {formatINR(plan.goal)}
            </caption>
            <TableHeader>
              <TableRow>
                <TableHead>Year</TableHead>
                {STACK.map((k) => (
                  <TableHead key={k} className="text-right">
                    {PRODUCTS.find((p) => p.key === k)?.short}
                  </TableHead>
                ))}
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {plan.timeline.map((point) => (
                <TableRow key={point.year}>
                  <TableCell className="font-mono">
                    {point.year === 0 ? "Today" : `Year ${point.year}`}
                  </TableCell>
                  {STACK.map((k) => (
                    <TableCell key={k} className="text-right font-mono">
                      {formatINR(point[k])}
                    </TableCell>
                  ))}
                  <TableCell className="text-right font-mono font-semibold">
                    {formatINR(point.total)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </details>
    </figure>
  );
}

function Column({
  point,
  heightPct,
  align,
  label,
}: {
  point: ProjectionPoint;
  heightPct: number;
  align: "start" | "center" | "end";
  label?: string;
}) {
  const segments = STACK.filter((k) => point[k] > 0);
  return (
    <div className="group relative flex h-full max-w-12 min-w-0 flex-1 flex-col justify-end">
      {/* Hit target is the whole column height, wider than the marks. */}
      <div className="flex flex-col-reverse gap-0.5" style={{ height: `${heightPct}%` }}>
        {segments.map((k, i) => (
          <span
            key={k}
            className={cn(
              "min-h-px w-full transition-opacity group-hover:opacity-85",
              SERIES_BG[k],
              i === segments.length - 1 && "rounded-t-[4px]",
            )}
            style={{ flexGrow: point[k], flexBasis: 0 }}
          />
        ))}
      </div>

      {label && (
        <span
          className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap font-mono text-[11px] font-semibold text-foreground"
          style={{ bottom: `calc(${heightPct}% + 4px)` }}
        >
          {label}
        </span>
      )}

      <div
        className={cn(
          "glass-pop pointer-events-none absolute z-10 hidden w-44 flex-col gap-1 rounded-lg p-2.5 text-xs group-hover:flex",
          align === "start" && "left-0",
          align === "center" && "left-1/2 -translate-x-1/2",
          align === "end" && "right-0",
        )}
        style={{ bottom: `calc(${Math.min(heightPct, 70)}% + 8px)` }}
      >
        <span className="font-semibold">{point.year === 0 ? "Today" : `After ${point.year} yr`}</span>
        {[...STACK].reverse().map((k) => (
          <span key={k} className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span className={cn("size-2 rounded-sm", SERIES_BG[k])} />
              {PRODUCTS.find((p) => p.key === k)?.short}
            </span>
            <span className="font-mono">{formatINR(point[k])}</span>
          </span>
        ))}
        <span className="flex justify-between gap-2 border-t border-line2 pt-1 font-semibold">
          Total <span className="font-mono">{formatINR(point.total)}</span>
        </span>
      </div>
    </div>
  );
}
