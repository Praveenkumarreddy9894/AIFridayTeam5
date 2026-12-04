import type { Holdings } from "@/lib/goalPlanner";

/**
 * SAMPLE customer portfolio for the demo dashboard. Not real data. Amounts are illustrative so the
 * goal planner has something to compute with.
 */

export type FixedDeposit = {
  id: string;
  principal: number;
  ratePct: number;
  maturity: string;
  instruction: "Auto-renew" | "Pay out" | "Not given";
};

export const SAMPLE_FDS: FixedDeposit[] = [
  { id: "FD ••••1024", principal: 125000, ratePct: 7.1, maturity: "[DATE]", instruction: "Auto-renew" },
  { id: "FD ••••2231", principal: 75000, ratePct: 6.9, maturity: "[DATE]", instruction: "Not given" },
];

export const SAMPLE_RD = {
  id: "RD ••••7781",
  monthly: 3000,
  ratePct: 6.75,
  instalmentsPaid: 12,
  instalmentsTotal: 60,
} as const;

export const SAMPLE_MF = {
  funds: 3,
  invested: 85000,
  value: 100000,
  monthlySip: 2000,
} as const;

const fdPrincipal = SAMPLE_FDS.reduce((sum, fd) => sum + fd.principal, 0);
/** Principal-weighted FD rate. */
const fdRate = SAMPLE_FDS.reduce((sum, fd) => sum + fd.principal * fd.ratePct, 0) / fdPrincipal;

/** Current holdings in the shape the goal planner needs (MF return is set by the user). */
export function sampleHoldings(mfExpectedReturnPct: number): Holdings {
  return {
    fd: { principal: fdPrincipal, ratePct: fdRate },
    rd: {
      balance: SAMPLE_RD.monthly * SAMPLE_RD.instalmentsPaid,
      monthly: SAMPLE_RD.monthly,
      ratePct: SAMPLE_RD.ratePct,
    },
    mf: { value: SAMPLE_MF.value, monthlySip: SAMPLE_MF.monthlySip, expectedReturnPct: mfExpectedReturnPct },
  };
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
export function currentValues(): Record<ProductKey, number> {
  const h = sampleHoldings(0);
  return { fd: h.fd.principal, mf: h.mf.value, rd: h.rd.balance };
}
