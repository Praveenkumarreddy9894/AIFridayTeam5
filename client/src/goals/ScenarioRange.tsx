import { cn, formatINR, formatINRCompact } from "@/lib/utils";

type ScenarioRangeProps = {
  adverse: number;
  central: number;
  favourable: number;
  target: number;
  className?: string;
};

/**
 * Component 05: the adverse–favourable range as a band, the central outcome as a tick and the target
 * as a dashed line, so a projection never reads as a single guaranteed number (risk R3). The bar is
 * decorative; the same figures are written out underneath.
 */
export function ScenarioRange({ adverse, central, favourable, target, className }: ScenarioRangeProps) {
  const lo = Math.min(adverse, target) * 0.9;
  const hi = Math.max(favourable, target) * 1.05;
  const span = hi - lo || 1;
  const at = (v: number) => `${((v - lo) / span) * 100}%`;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div aria-hidden className="relative mt-5 h-3 rounded-full bg-sunk">
        <span
          className="absolute inset-y-0 rounded-full bg-acc-soft ring-1 ring-primary/40"
          style={{ left: at(adverse), width: `calc(${at(favourable)} - ${at(adverse)})` }}
        />
        <span
          className="absolute -inset-y-1 w-1 -translate-x-1/2 rounded-full bg-primary"
          style={{ left: at(central) }}
        />
        <span
          className="absolute -inset-y-2 -translate-x-1/2 border-l-2 border-dashed border-foreground"
          style={{ left: at(target) }}
        >
          <span className="absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap font-mono text-[11px] font-semibold">
            Target {formatINRCompact(target)}
          </span>
        </span>
      </div>
      <dl className="grid grid-cols-3 gap-1 text-xs">
        <div className="flex flex-col">
          <dt className="text-muted-foreground">Adverse</dt>
          <dd className="font-mono">{formatINR(adverse)}</dd>
        </div>
        <div className="flex flex-col items-center text-center">
          <dt className="text-muted-foreground">Central</dt>
          <dd className="font-mono font-semibold">{formatINR(central)}</dd>
        </div>
        <div className="flex flex-col items-end text-right">
          <dt className="text-muted-foreground">Favourable</dt>
          <dd className="font-mono">{formatINR(favourable)}</dd>
        </div>
      </dl>
    </div>
  );
}
