import type { ReactNode } from "react";
import { Landmark, Repeat, TrendingUp } from "lucide-react";
import { Tile } from "@/components/Tile";
import { Progress } from "@/components/ui/progress";
import { cn, formatINR } from "@/lib/utils";
import {
  PRODUCTS,
  SAMPLE_FDS,
  SAMPLE_MF,
  SAMPLE_RD,
  SERIES_BG,
  currentValues,
  sampleHoldings,
  type ProductKey,
} from "@/portfolio/samplePortfolio";

const pct = (part: number, whole: number) => (whole === 0 ? 0 : (part / whole) * 100);
const formatPct = (value: number) => `${value.toFixed(1)}%`;

const ICONS: Record<ProductKey, typeof Landmark> = { fd: Landmark, mf: TrendingUp, rd: Repeat };

/** Allocation across FD, mutual funds and RD: one segmented bar plus a card per product. */
export function PortfolioOverview() {
  const values = currentValues();
  const total = values.fd + values.mf + values.rd;
  const fdRate = sampleHoldings(0).fd.ratePct;
  const mfGain = SAMPLE_MF.value - SAMPLE_MF.invested;

  const details: Record<ProductKey, ReactNode> = {
    fd: (
      <>
        <Detail label="Deposits" value={String(SAMPLE_FDS.length)} />
        <Detail label="Avg. rate" value={`${fdRate.toFixed(2)}% p.a.`} />
      </>
    ),
    mf: (
      <>
        <Detail label="Funds · SIP" value={`${SAMPLE_MF.funds} · ${formatINR(SAMPLE_MF.monthlySip)}/mo`} />
        <Detail
          label="Gain"
          value={`+${formatINR(mfGain)} (${formatPct(pct(mfGain, SAMPLE_MF.invested))})`}
          valueClassName="text-ok-ink"
        />
      </>
    ),
    rd: (
      <>
        <Detail label="Instalment" value={`${formatINR(SAMPLE_RD.monthly)}/mo · ${SAMPLE_RD.ratePct}%`} />
        <div className="flex flex-col gap-1">
          <Progress
            value={pct(SAMPLE_RD.instalmentsPaid, SAMPLE_RD.instalmentsTotal)}
            aria-label="RD instalments paid"
            aria-valuetext={`${SAMPLE_RD.instalmentsPaid} of ${SAMPLE_RD.instalmentsTotal} instalments paid`}
          />
          <span className="text-xs text-muted-foreground">
            {SAMPLE_RD.instalmentsPaid} of {SAMPLE_RD.instalmentsTotal} instalments paid
          </span>
        </div>
      </>
    ),
  };

  return (
    <Tile span="4x1" tag="Sample data" title="Your portfolio">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <p className="flex flex-col">
          <span className="text-xs text-muted-foreground">Current value</span>
          <span className="font-mono text-2xl font-bold">{formatINR(total)}</span>
        </p>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink2" aria-label="Legend">
          {PRODUCTS.map((p) => (
            <li key={p.key} className="flex items-center gap-1.5">
              <span aria-hidden className={cn("size-2.5 rounded-sm", SERIES_BG[p.key])} />
              {p.label}
            </li>
          ))}
        </ul>
      </div>

      {/* Allocation bar: decorative; the same numbers are in the cards below. */}
      <div aria-hidden className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full">
        {PRODUCTS.map((p) => (
          <span
            key={p.key}
            className={cn("h-full", SERIES_BG[p.key])}
            style={{ width: `${pct(values[p.key], total)}%` }}
          />
        ))}
      </div>

      <ul className="grid gap-3 md:grid-cols-3" aria-label="Holdings by product">
        {PRODUCTS.map((p) => {
          const Icon = ICONS[p.key];
          return (
            <li key={p.key} className="flex flex-col gap-3 rounded-xl border border-line2 bg-sunk p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <span
                    aria-hidden
                    className="flex size-8 items-center justify-center rounded-lg bg-acc-soft text-acc-ink"
                  >
                    <Icon className="size-4" />
                  </span>
                  {p.label}
                </span>
                <span className="flex items-center gap-1.5 font-mono text-xs text-ink2">
                  <span aria-hidden className={cn("size-2 rounded-full", SERIES_BG[p.key])} />
                  {formatPct(pct(values[p.key], total))}
                  <span className="sr-only"> of portfolio</span>
                </span>
              </div>
              <p className="font-mono text-xl font-bold">{formatINR(values[p.key])}</p>
              <div className="flex flex-col gap-1.5">{details[p.key]}</div>
            </li>
          );
        })}
      </ul>
    </Tile>
  );
}

function Detail({ label, value, valueClassName }: { label: string; value: string; valueClassName?: string }) {
  return (
    <p className="flex items-baseline justify-between gap-2 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <span className={cn("font-mono text-ink2", valueClassName)}>{value}</span>
    </p>
  );
}
