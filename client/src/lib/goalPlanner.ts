/**
 * Goal planner maths: can the customer's current FD, RD and mutual-fund holdings reach a target
 * corpus in N years, and if not, how much more to put into an RD (monthly) or an FD (one-time)?
 *
 * Simplifying assumptions (shown to the user on screen):
 * - FDs compound quarterly and are renewed at the same rate on maturity until the goal date.
 * - The RD instalment continues every month until the goal date, at the same rate (quarterly
 *   compounding, expressed as an equivalent monthly rate); deposits are made at the start of the month.
 * - Mutual funds grow at a constant assumed annual return; the SIP continues monthly.
 * - Pre-tax figures. Not financial advice.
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
  /** Year-by-year value of the current holdings, from today (year 0) to the goal year. */
  timeline: ProjectionPoint[];
  achievable: boolean;
  /** How far the projection falls short of the goal (0 when achievable). */
  shortfall: number;
  /** projected / goal, capped at 1. */
  progress: number;
  /** Extra monthly RD instalment that closes the shortfall by itself. */
  extraMonthlyRd: number;
  /** Extra one-time FD today that closes the shortfall by itself. */
  extraLumpSumFd: number;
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

export function planGoal(h: Holdings, goal: number, years: number): GoalPlan {
  if (!(goal > 0) || !(years > 0)) throw new RangeError("goal and years must be positive");
  const timeline = Array.from({ length: Math.floor(years) + 1 }, (_, y) => projectAt(h, y));
  const projected = projectAt(h, years);
  if (timeline.at(-1)?.year !== years) timeline.push(projected);

  const shortfall = Math.max(0, goal - projected.total);
  const months = Math.round(years * 12);
  const rdFactor = annuityDueFactor(quarterlyToMonthly(h.rd.ratePct), months);
  const fdFactor = growth(quarterlyToMonthly(h.fd.ratePct), months);

  return {
    goal,
    years,
    projected,
    timeline,
    achievable: shortfall === 0,
    shortfall,
    progress: Math.min(1, projected.total / goal),
    // Round up to the next rupee so the plan really reaches the goal.
    extraMonthlyRd: shortfall === 0 ? 0 : Math.ceil(shortfall / rdFactor),
    extraLumpSumFd: shortfall === 0 ? 0 : Math.ceil(shortfall / fdFactor),
  };
}
