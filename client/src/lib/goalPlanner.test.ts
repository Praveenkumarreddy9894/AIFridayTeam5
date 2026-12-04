import { describe, expect, it } from "vitest";
import { annuityDueFactor, planGoal, projectAt, quarterlyToMonthly, type Holdings } from "@/lib/goalPlanner";

const NONE: Holdings = {
  fd: { principal: 0, ratePct: 7 },
  rd: { balance: 0, monthly: 0, ratePct: 7 },
  mf: { value: 0, monthlySip: 0, expectedReturnPct: 12 },
};

describe("goal planner maths", () => {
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

  it("reports an achievable goal with no extra investment", () => {
    const plan = planGoal({ ...NONE, fd: { principal: 900000, ratePct: 7 } }, 1000000, 5);
    expect(plan.achievable).toBe(true);
    expect(plan.shortfall).toBe(0);
    expect(plan.progress).toBe(1);
    expect(plan.extraMonthlyRd).toBe(0);
    expect(plan.timeline.map((t) => t.year)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it("works out the extra RD or FD that exactly closes a shortfall", () => {
    const h: Holdings = {
      fd: { principal: 200000, ratePct: 7 },
      rd: { balance: 0, monthly: 2000, ratePct: 6.5 },
      mf: { value: 0, monthlySip: 0, expectedReturnPct: 12 },
    };
    const plan = planGoal(h, 1000000, 5);
    expect(plan.achievable).toBe(false);
    expect(plan.shortfall).toBeGreaterThan(0);

    const withExtraRd = projectAt({ ...h, rd: { ...h.rd, monthly: h.rd.monthly + plan.extraMonthlyRd } }, 5);
    expect(withExtraRd.total).toBeGreaterThanOrEqual(1000000);
    const withExtraFd = projectAt(
      { ...h, fd: { ...h.fd, principal: h.fd.principal + plan.extraLumpSumFd } },
      5,
    );
    expect(withExtraFd.total).toBeGreaterThanOrEqual(1000000);
    // ...and not by more than a rupee's rounding.
    expect(withExtraFd.total - 1000000).toBeLessThan(2);
  });

  it("rejects a non-positive goal or horizon", () => {
    expect(() => planGoal(NONE, 0, 5)).toThrow(RangeError);
    expect(() => planGoal(NONE, 100, 0)).toThrow(RangeError);
  });
});
