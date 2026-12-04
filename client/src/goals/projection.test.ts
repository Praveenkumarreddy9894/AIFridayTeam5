import { describe, expect, it } from "vitest";
import {
  annuityDueFactor,
  chartYears,
  goalPath,
  holdingsFor,
  planGoal,
  projectAt,
  projectGoal,
  quarterlyToMonthly,
  yearsUntil,
  type Holdings,
  type Portfolio,
} from "@app/shared";

const NONE: Holdings = {
  fd: { principal: 0, ratePct: 7 },
  rd: { balance: 0, monthly: 0, ratePct: 7 },
  mf: { value: 0, monthlySip: 0, expectedReturnPct: 12 },
};

const PORTFOLIO: Portfolio = {
  fixedDeposits: [
    {
      id: "fd_1",
      maskedNumber: "FD ••••2231",
      principal: 100_000,
      ratePct: 7,
      maturityDate: "2027-01-01",
      instruction: "auto_renew",
      interestEarnedFy: 0,
    },
  ],
  recurringDeposits: [],
  mutualFunds: [
    { id: "mf_1", fundName: "[Fund A]", invested: 40_000, currentValue: 50_000, monthlySip: 1_000 },
  ],
};

describe("projection maths", () => {
  it("compounds an FD quarterly", () => {
    const p = projectAt({ ...NONE, fd: { principal: 100000, ratePct: 8 } }, 1);
    // 1,00,000 × (1.02)^4
    expect(p.fd).toBeCloseTo(108243.22, 1);
  });

  it("values an RD as start-of-month deposits", () => {
    const m = quarterlyToMonthly(7);
    expect(annuityDueFactor(m, 1)).toBeCloseTo(1 + m, 10);
    expect(annuityDueFactor(0, 12)).toBe(12);
    const p = projectAt({ ...NONE, rd: { balance: 0, monthly: 1000, ratePct: 7 } }, 1);
    expect(p.rd).toBeGreaterThan(12000);
    expect(p.rd).toBeLessThan(12500);
  });

  it("reports an achievable goal", () => {
    const plan = planGoal({ ...NONE, fd: { principal: 900000, ratePct: 7 } }, 1000000, 5);
    expect(plan.achievable).toBe(true);
    expect(plan.shortfall).toBe(0);
    expect(plan.progress).toBe(1);
    expect(plan.timeline.map((t) => t.year)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it("rejects a non-positive goal or horizon", () => {
    expect(() => planGoal(NONE, 0, 5)).toThrow(RangeError);
    expect(() => planGoal(NONE, 100, 0)).toThrow(RangeError);
  });
});

describe("goal scenarios", () => {
  it("counts only the holdings earmarked to the goal", () => {
    expect(holdingsFor(PORTFOLIO, ["mf_1"], "central").fd.principal).toBe(0);
    expect(holdingsFor(PORTFOLIO, null, "central").fd.principal).toBe(100_000);
  });

  it("orders the range adverse ≤ central ≤ favourable", () => {
    const p = projectGoal(
      PORTFOLIO,
      { holdingIds: ["fd_1", "mf_1"], targetAmount: 300_000, targetDate: "2031-12-04" },
      "2026-12-04",
    );
    expect(p.allocatedValue).toBe(150_000);
    expect(p.adverse).toBeLessThan(p.central);
    expect(p.central).toBeLessThan(p.favourable);
  });

  it("is on track only when the central projection reaches the target", () => {
    const goal = { holdingIds: ["fd_1"], targetDate: "2031-12-04" };
    const central = projectGoal(PORTFOLIO, { ...goal, targetAmount: 1 }, "2026-12-04").central;
    expect(projectGoal(PORTFOLIO, { ...goal, targetAmount: central }, "2026-12-04").status).toBe("on_track");
    expect(projectGoal(PORTFOLIO, { ...goal, targetAmount: central + 1 }, "2026-12-04").status).toBe(
      "behind",
    );
  });

  it("measures the horizon in years, never below a month", () => {
    expect(yearsUntil("2031-12-04", "2026-12-04")).toBeCloseTo(5, 2);
    expect(yearsUntil("2026-12-01", "2026-12-04")).toBeCloseTo(1 / 12, 5);
  });
});

describe("what it would take (goal path)", () => {
  const goal = { holdingIds: ["fd_1", "mf_1"], targetDate: "2031-12-04" };

  it("works out extra monthly, one-time and later-date options that each close the gap", () => {
    const p = goalPath(PORTFOLIO, { ...goal, targetAmount: 1_000_000 }, "2026-12-04");
    expect(p.shortfall).toBeGreaterThan(0);
    expect(p.savingsRatePct).toBe(7); // the goal's own FD rate
    const end = p.points.at(-1);
    // Each option reaches the target on its own, overshooting by no more than rounding.
    expect(end?.withMonthly).toBeGreaterThanOrEqual(1_000_000);
    expect((end?.withMonthly ?? 0) - 1_000_000).toBeLessThan(100);
    expect(end?.withLumpSum).toBeGreaterThanOrEqual(1_000_000);
    expect((end?.withLumpSum ?? 0) - 1_000_000).toBeLessThan(5);
    expect(p.reachedOn && p.reachedOn > "2031-12-04").toBe(true);
    expect(p.points.map((pt) => Math.round(pt.year))).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it("shows a buffer and no options when the goal is on track", () => {
    const p = goalPath(PORTFOLIO, { ...goal, targetAmount: 100_000 }, "2026-12-04");
    expect(p.shortfall).toBe(0);
    expect(p.buffer).toBeGreaterThan(0);
    expect(p.extraMonthly).toBe(0);
    expect(p.points.every((pt) => pt.withMonthly === null && pt.withLumpSum === null)).toBe(true);
    expect(p.reachedOn).toBe("2026-12-04");
  });
});

describe("chart years", () => {
  it("ends on the goal date without a near-duplicate whole year", () => {
    expect(chartYears(5)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(chartYears(10.002)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10.002]);
    expect(chartYears(2.5)).toEqual([0, 1, 2, 2.5]);
    expect(chartYears(1 / 12)).toEqual([0, 1 / 12]);
  });
});
