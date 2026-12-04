import { addMonthsIso } from "./goals";
import type { Portfolio } from "./portfolio";

/**
 * Projection maths shared by the client (charts, form preview) and the server (nightly goal
 * snapshots), so both always agree on a goal's status and scenario range.
 *
 * Simplifying assumptions (shown to the user on screen):
 * - FDs compound quarterly and are renewed on maturity until the goal date.
 * - The RD instalment continues every month until the goal date (quarterly compounding,
 *   expressed as an equivalent monthly rate); deposits are made at the start of the month.
 * - Mutual funds grow at a constant annual return; the SIP continues monthly.
 * - Pre-tax figures. Illustrative, not guaranteed, and not financial advice.
 */

export type Holdings = {
  fd: { principal: number; ratePct: number };
  rd: { balance: number; monthly: number; ratePct: number };
  mf: { value: number; monthlySip: number; expectedReturnPct: number };
};

export type ProjectionPoint = { year: number; fd: number; rd: number; mf: number; total: number };

export type GoalPlan = {
  goal: number;
  years: number;
  projected: ProjectionPoint;
  /** Year-by-year value of the holdings, from today (year 0) to the goal date. */
  timeline: ProjectionPoint[];
  achievable: boolean;
  /** How far the projection falls short of the goal (0 when achievable). */
  shortfall: number;
  /** projected / goal, capped at 1. */
  progress: number;
};

/** Equivalent monthly rate for an annual rate compounded quarterly. */
export const quarterlyToMonthly = (ratePct: number) => (1 + ratePct / 400) ** (1 / 3) - 1;
/** Equivalent monthly rate for an effective annual return. */
export const annualToMonthly = (ratePct: number) => (1 + ratePct / 100) ** (1 / 12) - 1;

/** Value after `months` of a lump sum at monthly rate m. */
const growth = (m: number, months: number) => (1 + m) ** months;

/** Future value of `months` deposits of 1, each at the start of a month, at monthly rate m. */
export function annuityDueFactor(m: number, months: number): number {
  if (months <= 0) return 0;
  if (m === 0) return months;
  return ((growth(m, months) - 1) / m) * (1 + m);
}

export function projectAt(h: Holdings, year: number): ProjectionPoint {
  const months = Math.round(year * 12);
  const fdM = quarterlyToMonthly(h.fd.ratePct);
  const rdM = quarterlyToMonthly(h.rd.ratePct);
  const mfM = annualToMonthly(h.mf.expectedReturnPct);

  const fd = h.fd.principal * growth(fdM, months);
  const rd = h.rd.balance * growth(rdM, months) + h.rd.monthly * annuityDueFactor(rdM, months);
  const mf = h.mf.value * growth(mfM, months) + h.mf.monthlySip * annuityDueFactor(mfM, months);
  return { year, fd, rd, mf, total: fd + rd + mf };
}

/**
 * Whole years from 0, ending exactly at `years`. A whole year within two weeks of the goal date is
 * dropped, so the chart never shows two points (and two labels) on top of each other.
 */
export function chartYears(years: number): number[] {
  const whole = Array.from({ length: Math.floor(years) + 1 }, (_, y) => y).filter(
    (y) => y === 0 || years - y > 14 / 365.25,
  );
  return whole.at(-1) === years ? whole : [...whole, years];
}

export function planGoal(h: Holdings, goal: number, years: number): GoalPlan {
  if (!(goal > 0) || !(years > 0)) throw new RangeError("goal and years must be positive");
  const projected = projectAt(h, years);
  const timeline = [
    ...chartYears(years)
      .slice(0, -1)
      .map((y) => projectAt(h, y)),
    projected,
  ];

  const shortfall = Math.max(0, goal - projected.total);
  return {
    goal,
    years,
    projected,
    timeline,
    achievable: shortfall === 0,
    shortfall,
    progress: Math.min(1, projected.total / goal),
  };
}

/* ---------- Scenarios (component 05) ---------- */

export type ScenarioKey = "adverse" | "central" | "favourable";

/**
 * Illustrative market assumptions for the three scenarios. Deposit renewals are assumed to happen
 * at today's rate shifted by `depositRateShiftPct`; mutual funds grow at `mfReturnPct` a year.
 */
export const SCENARIOS: Record<
  ScenarioKey,
  { label: string; mfReturnPct: number; depositRateShiftPct: number }
> = {
  adverse: { label: "Adverse", mfReturnPct: 4, depositRateShiftPct: -1 },
  central: { label: "Central", mfReturnPct: 10, depositRateShiftPct: 0 },
  favourable: { label: "Favourable", mfReturnPct: 14, depositRateShiftPct: 0.5 },
};

const sum = <T>(items: readonly T[], pick: (item: T) => number) => items.reduce((s, i) => s + pick(i), 0);
const weightedRate = <T>(items: readonly T[], weight: (i: T) => number, rate: (i: T) => number) => {
  const total = sum(items, weight);
  return total === 0 ? 0 : sum(items, (i) => weight(i) * rate(i)) / total;
};

/** The holdings earmarked to a goal (or all holdings when `holdingIds` is null), under one scenario. */
export function holdingsFor(
  portfolio: Portfolio,
  holdingIds: readonly string[] | null,
  scenario: ScenarioKey,
): Holdings {
  const pick = <T extends { id: string }>(items: readonly T[]) =>
    holdingIds === null ? items : items.filter((i) => holdingIds.includes(i.id));
  const fds = pick(portfolio.fixedDeposits);
  const rds = pick(portfolio.recurringDeposits);
  const mfs = pick(portfolio.mutualFunds);
  const { mfReturnPct, depositRateShiftPct } = SCENARIOS[scenario];
  const shifted = (rate: number) => Math.max(0, rate + depositRateShiftPct);
  return {
    fd: {
      principal: sum(fds, (fd) => fd.principal),
      ratePct: shifted(
        weightedRate(
          fds,
          (fd) => fd.principal,
          (fd) => fd.ratePct,
        ),
      ),
    },
    rd: {
      balance: sum(rds, (rd) => rd.monthlyInstalment * rd.instalmentsPaid),
      monthly: sum(rds, (rd) => rd.monthlyInstalment),
      ratePct: shifted(
        weightedRate(
          rds,
          (rd) => rd.monthlyInstalment,
          (rd) => rd.ratePct,
        ),
      ),
    },
    mf: {
      value: sum(mfs, (f) => f.currentValue),
      monthlySip: sum(mfs, (f) => f.monthlySip),
      expectedReturnPct: mfReturnPct,
    },
  };
}

/** Today's value of a set of holdings (RD: instalments paid so far, interest not included). */
export const holdingsValue = (h: Holdings) => h.fd.principal + h.rd.balance + h.mf.value;

const DAY_MS = 24 * 60 * 60 * 1000;
/** The shortest horizon a projection uses, so a goal due today still gets a sensible figure. */
const MIN_YEARS = 1 / 12;

/** Years (fractional) from `today` to `targetDate`, both ISO yyyy-mm-dd. */
export function yearsUntil(targetDate: string, today: string): number {
  const days = (Date.parse(`${targetDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY_MS;
  return Math.max(MIN_YEARS, days / 365.25);
}

export type GoalStatus = "on_track" | "behind";

export type GoalProjection = {
  /** Today's value of the holdings earmarked to the goal. */
  allocatedValue: number;
  adverse: number;
  central: number;
  favourable: number;
  /** On track when the central projection reaches the target. */
  status: GoalStatus;
};

export function projectGoal(
  portfolio: Portfolio,
  goal: { holdingIds: readonly string[]; targetAmount: number; targetDate: string },
  today: string,
): GoalProjection {
  const years = yearsUntil(goal.targetDate, today);
  const at = (s: ScenarioKey) =>
    Math.round(projectAt(holdingsFor(portfolio, goal.holdingIds, s), years).total);
  const central = at("central");
  return {
    allocatedValue: Math.round(holdingsValue(holdingsFor(portfolio, goal.holdingIds, "central"))),
    adverse: at("adverse"),
    central,
    favourable: at("favourable"),
    status: central >= goal.targetAmount ? "on_track" : "behind",
  };
}

/* ---------- What it would take (gap-closing illustrations) ---------- */

/** Rate the extra money is assumed to earn when no deposit rate is available. */
export const DEFAULT_SAVINGS_RATE_PCT = 7;
const MAX_MONTHS = 40 * 12;

export type PathPoint = {
  /** Years from today (fractional for the final point). */
  year: number;
  /** Current holdings, central scenario. */
  current: number;
  adverse: number;
  favourable: number;
  /** Current holdings plus the extra monthly saving (null when on track). */
  withMonthly: number | null;
  /** Current holdings plus the one-time top-up today (null when on track). */
  withLumpSum: number | null;
};

export type GoalPath = {
  target: number;
  years: number;
  /** Central projection at the goal date. */
  projected: number;
  adverseAtGoal: number;
  /** target − central projection; 0 when on track. */
  shortfall: number;
  /** Central projection − target; 0 when behind. */
  buffer: number;
  /** The rate the extra money is assumed to earn (the goal's deposit rate). */
  savingsRatePct: number;
  /** Extra saving each month, from next month to the goal date, that closes the gap on its own. */
  extraMonthly: number;
  /** Extra one-time amount today that closes the gap on its own. */
  extraLumpSum: number;
  /** The earliest date the current holdings reach the target (central), or null if not within 40 years. */
  reachedOn: string | null;
  points: PathPoint[];
};

/**
 * Projects a goal's own holdings to the goal date and, if the central scenario falls short, works
 * out three illustrative ways the gap could close: more each month, a one-time top-up, or a later
 * date. Product-neutral: the extra money is assumed to earn the goal's deposit rate.
 */
export function goalPath(
  portfolio: Portfolio,
  goal: { holdingIds: readonly string[]; targetAmount: number; targetDate: string },
  today: string,
): GoalPath {
  const years = yearsUntil(goal.targetDate, today);
  const months = Math.round(years * 12);
  const central = holdingsFor(portfolio, goal.holdingIds, "central");
  const adverse = holdingsFor(portfolio, goal.holdingIds, "adverse");
  const favourable = holdingsFor(portfolio, goal.holdingIds, "favourable");

  // The goal's own deposit rate (FD by principal, RD by instalment), else the portfolio's, else a default.
  const depositRate = (h: Holdings) => {
    const fdW = h.fd.principal;
    const rdW = h.rd.balance + h.rd.monthly;
    return fdW + rdW > 0 ? (h.fd.ratePct * fdW + h.rd.ratePct * rdW) / (fdW + rdW) : 0;
  };
  const savingsRatePct =
    depositRate(central) || depositRate(holdingsFor(portfolio, null, "central")) || DEFAULT_SAVINGS_RATE_PCT;
  const m = quarterlyToMonthly(savingsRatePct);

  const projected = projectAt(central, years).total;
  const shortfall = Math.max(0, goal.targetAmount - projected);
  const extraMonthly = shortfall === 0 ? 0 : Math.ceil(shortfall / annuityDueFactor(m, months));
  const extraLumpSum = shortfall === 0 ? 0 : Math.ceil(shortfall / (1 + m) ** months);

  let reachedOn: string | null = null;
  for (let n = 0; n <= MAX_MONTHS; n += 1) {
    if (projectAt(central, n / 12).total >= goal.targetAmount) {
      reachedOn = addMonthsIso(today, n);
      break;
    }
  }

  const points = chartYears(years).map((year): PathPoint => {
    const n = Math.round(year * 12);
    const current = projectAt(central, year).total;
    return {
      year,
      current: Math.round(current),
      adverse: Math.round(projectAt(adverse, year).total),
      favourable: Math.round(projectAt(favourable, year).total),
      withMonthly: shortfall === 0 ? null : Math.round(current + extraMonthly * annuityDueFactor(m, n)),
      withLumpSum: shortfall === 0 ? null : Math.round(current + extraLumpSum * (1 + m) ** n),
    };
  });

  return {
    target: goal.targetAmount,
    years,
    projected: Math.round(projected),
    adverseAtGoal: Math.round(projectAt(adverse, years).total),
    shortfall: Math.round(shortfall),
    buffer: Math.round(Math.max(0, projected - goal.targetAmount)),
    savingsRatePct,
    extraMonthly,
    extraLumpSum,
    reachedOn,
    points,
  };
}
