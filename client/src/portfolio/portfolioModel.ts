import type { FixedDeposit, Portfolio } from "@app/shared";

/** Derived figures for the customer's portfolio, computed from GET /api/portfolio. */

const sum = <T>(items: readonly T[], pick: (item: T) => number) => items.reduce((s, i) => s + pick(i), 0);
/** Average of `rate` weighted by `weight`; 0 when there is nothing to weigh. */
const weightedRate = <T>(items: readonly T[], weight: (i: T) => number, rate: (i: T) => number) => {
  const total = sum(items, weight);
  return total === 0 ? 0 : sum(items, (i) => weight(i) * rate(i)) / total;
};

export const fdPrincipal = (p: Portfolio) => sum(p.fixedDeposits, (fd) => fd.principal);
/** Principal-weighted FD rate. */
export const fdAverageRate = (p: Portfolio) =>
  weightedRate(
    p.fixedDeposits,
    (fd) => fd.principal,
    (fd) => fd.ratePct,
  );
/** RD balance so far: instalments paid × monthly instalment (interest not included). */
export const rdBalance = (p: Portfolio) =>
  sum(p.recurringDeposits, (rd) => rd.monthlyInstalment * rd.instalmentsPaid);
export const mfValue = (p: Portfolio) => sum(p.mutualFunds, (f) => f.currentValue);
export const mfInvested = (p: Portfolio) => sum(p.mutualFunds, (f) => f.invested);
export const mfMonthlySip = (p: Portfolio) => sum(p.mutualFunds, (f) => f.monthlySip);
/** FD interest credited this financial year, before TDS. */
export const interestEarnedFy = (p: Portfolio) => sum(p.fixedDeposits, (fd) => fd.interestEarnedFy);

/** Today's local date as yyyy-mm-dd, comparable with the API's ISO dates. */
export function todayIso(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** The FD that matures soonest from today, if any. */
export function nextMaturity(p: Portfolio, today = todayIso()): FixedDeposit | undefined {
  return p.fixedDeposits
    .filter((fd) => fd.maturityDate >= today)
    .sort((a, b) => a.maturityDate.localeCompare(b.maturityDate))[0];
}

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-12-16" → "16 Dec 2026" (Indian day-month order). */
export function formatDate(iso: string): string {
  return dateFormatter.format(new Date(`${iso}T00:00:00Z`));
}

export const PRODUCTS = [
  { key: "fd", label: "Fixed deposits", short: "FD" },
  { key: "mf", label: "Mutual funds", short: "MF" },
  { key: "rd", label: "Recurring deposit", short: "RD" },
] as const;

export type ProductKey = (typeof PRODUCTS)[number]["key"];

/** Token-backed swatch classes for each product (validated palette in globals.css). */
export const SERIES_BG: Record<ProductKey, string> = {
  fd: "bg-series-fd",
  mf: "bg-series-mf",
  rd: "bg-series-rd",
};
export const SERIES_FILL: Record<ProductKey, string> = {
  fd: "fill-series-fd",
  mf: "fill-series-mf",
  rd: "fill-series-rd",
};

/** Current value of each product today. */
export function currentValues(p: Portfolio): Record<ProductKey, number> {
  return { fd: fdPrincipal(p), mf: mfValue(p), rd: rdBalance(p) };
}
