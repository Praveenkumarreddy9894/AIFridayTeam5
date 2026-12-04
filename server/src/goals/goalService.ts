import {
  GOAL_REVIEW_MONTHS,
  addMonthsIso,
  goalDateBounds,
  projectGoal,
  type AdviserChange,
  type AdviserQueue,
  type ChangeRequest,
  type Goal,
  type GoalChangeBody,
  type GoalChangeItem,
  type GoalValues,
  type GoalsOverview,
  type Meeting,
  type Portfolio,
} from "@app/shared";
import type { UserStore } from "../auth/userStore";
import type { PortfolioStore } from "../portfolio/portfolioStore";
import {
  AllocationConflictError,
  type GoalRecord,
  type GoalStore,
  type MeetingRecord,
  type Snapshot,
  type StoredChangeRequest,
} from "./goalStore";

/** A refusal the route turns into an HTTP status with a safe, user-facing message. */
export class GoalServiceError extends Error {
  constructor(
    readonly status: 400 | 404 | 409,
    message: string,
  ) {
    super(message);
    this.name = "GoalServiceError";
  }
}

/** "What's changed" compares today with the snapshot from about a month ago (component 06). */
const WHATS_CHANGED_DAYS = 28;
/** Adviser decisions stay visible to the client for this long. */
const RECENT_DECISION_DAYS = 30;
/** The adviser's prep-status view covers meetings in this window. */
const UPCOMING_MEETING_DAYS = 14;
/** Market moves smaller than this aren't worth a line in "what's changed". */
const MIN_VALUE_CHANGE = 500;

const DAY_MS = 24 * 60 * 60 * 1000;
export const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const addDaysIso = (iso: string, days: number) =>
  isoDay(new Date(Date.parse(`${iso}T00:00:00Z`) + days * DAY_MS));

const publicRequest = ({ userId: _userId, ...request }: StoredChangeRequest): ChangeRequest => request;

const toMeeting = (m: MeetingRecord): Meeting => ({
  id: m.id,
  scheduledFor: m.scheduledFor,
  prep: {
    status: m.prepCompletedAt ? "completed" : m.prepStartedAt ? "in_progress" : "not_started",
    startedAt: m.prepStartedAt,
    completedAt: m.prepCompletedAt,
    seconds: m.prepSeconds,
    questions: m.questions,
  },
});

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? (sorted[mid] ?? null) : ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
}

/** Plain-English change items between an earlier snapshot and today's, in a fixed order. */
export function diffSnapshots(before: Snapshot, now: Snapshot): GoalChangeItem[] {
  const items: GoalChangeItem[] = [];
  if (before.targetAmount !== now.targetAmount)
    items.push({ kind: "target", from: before.targetAmount, to: now.targetAmount });
  if (before.targetDate !== now.targetDate)
    items.push({ kind: "date", from: before.targetDate, to: now.targetDate });
  if (Math.abs(now.allocatedValue - before.allocatedValue) >= MIN_VALUE_CHANGE)
    items.push({ kind: "value", from: before.allocatedValue, to: now.allocatedValue });
  if (Math.abs(now.central - before.central) >= MIN_VALUE_CHANGE)
    items.push({ kind: "central", from: before.central, to: now.central });
  if (before.status !== now.status) items.push({ kind: "status", from: before.status, to: now.status });
  return items;
}

export type GoalService = ReturnType<typeof createGoalService>;

export function createGoalService({
  goals,
  portfolio,
  users,
  clock = () => new Date(),
}: {
  goals: GoalStore;
  portfolio: PortfolioStore;
  users: Pick<UserStore, "findById">;
  clock?: () => Date;
}) {
  const today = () => isoDay(clock());
  const nowIso = () => clock().toISOString();

  const portfolioIds = (p: Portfolio) =>
    new Set([...p.fixedDeposits, ...p.recurringDeposits, ...p.mutualFunds].map((h) => h.id));

  /** Projects a goal on today's holdings and stores today's snapshot (the "nightly refresh"). */
  function snapshot(goal: GoalRecord, holdings: Portfolio, day: string): Snapshot {
    // A holding that has since closed (e.g. an FD paid out) simply stops counting toward the goal.
    const live = portfolioIds(holdings);
    const projection = projectGoal(
      holdings,
      { ...goal, holdingIds: goal.holdingIds.filter((id) => live.has(id)) },
      day,
    );
    const snap: Snapshot = {
      asAt: day,
      ...projection,
      targetAmount: goal.targetAmount,
      targetDate: goal.targetDate,
    };
    goals.saveSnapshot(goal.id, snap);
    return snap;
  }

  function goalView(
    goal: GoalRecord,
    holdings: Portfolio,
    pending: StoredChangeRequest[],
    day: string,
  ): Goal {
    const now = snapshot(goal, holdings, day);
    const before =
      goals.snapshotOnOrBefore(goal.id, addDaysIso(day, -WHATS_CHANGED_DAYS)) ??
      goals.earliestSnapshotBefore(goal.id, day);
    const pendingChange = pending.find((r) => r.goalId === goal.id);
    return {
      id: goal.id,
      name: goal.name,
      targetAmount: goal.targetAmount,
      targetDate: goal.targetDate,
      holdingIds: goal.holdingIds,
      lastReviewedAt: goal.lastReviewedAt,
      needsReview: goal.lastReviewedAt <= addMonthsIso(day, -GOAL_REVIEW_MONTHS),
      projection: {
        allocatedValue: now.allocatedValue,
        adverse: now.adverse,
        central: now.central,
        favourable: now.favourable,
        status: now.status,
      },
      whatsChanged: before ? { since: before.asAt, items: diffSnapshots(before, now) } : null,
      pendingChange: pendingChange ? publicRequest(pendingChange) : null,
    };
  }

  function overview(userId: string): GoalsOverview {
    const day = today();
    const holdings = portfolio.forUser(userId);
    const pending = goals.pendingRequests(userId);
    const meeting = goals.nextMeeting(userId, day);
    const recentSince = new Date(clock().getTime() - RECENT_DECISION_DAYS * DAY_MS).toISOString();
    return {
      asAt: day,
      goals: goals.listGoals(userId).map((g) => goalView(g, holdings, pending, day)),
      pendingNewGoals: pending.filter((r) => r.kind === "create").map(publicRequest),
      recentDecisions: goals.recentDecisions(userId, recentSince).map(publicRequest),
      meeting: meeting ? toMeeting(meeting) : null,
    };
  }

  /** Checks a proposed goal against the client's own holdings and the other goals' earmarks. */
  function validateProposal(userId: string, proposed: GoalValues, goalId: string | null, day: string) {
    const { min, max } = goalDateBounds(day);
    if (proposed.targetDate < min || proposed.targetDate > max) {
      throw new GoalServiceError(400, "Choose a goal date between one month and 40 years from today.");
    }
    const owned = portfolioIds(portfolio.forUser(userId));
    if (!proposed.holdingIds.every((id) => owned.has(id))) {
      // Same message whether the id is unknown or belongs to someone else.
      throw new GoalServiceError(400, "One of the selected holdings isn't in your portfolio.");
    }
    const taken = goals.allocatedHoldingIds(userId, goalId ?? undefined);
    for (const r of goals.pendingRequests(userId)) {
      if (goalId === null || r.goalId !== goalId) r.proposed.holdingIds.forEach((id) => taken.add(id));
    }
    if (proposed.holdingIds.some((id) => taken.has(id))) {
      throw new GoalServiceError(409, "A selected holding is already set aside for another goal.");
    }
  }

  function submitChange(userId: string, body: GoalChangeBody): ChangeRequest {
    const day = today();
    let goalId: string | null = null;
    let proposed: GoalValues;
    if (body.kind === "create") {
      proposed = body.goal;
    } else {
      const existing = goals.getGoal(userId, body.goalId);
      if (!existing) throw new GoalServiceError(404, "Goal not found.");
      goalId = existing.id;
      if (goals.pendingRequests(userId).some((r) => r.goalId === goalId)) {
        throw new GoalServiceError(409, "This goal already has a change waiting for your adviser.");
      }
      proposed =
        body.kind === "update"
          ? body.goal
          : {
              name: existing.name,
              targetAmount: existing.targetAmount,
              targetDate: existing.targetDate,
              holdingIds: existing.holdingIds,
            };
    }
    // A "still correct" confirmation keeps today's values, so only new values need checking.
    if (body.kind !== "reconfirm") validateProposal(userId, proposed, goalId, day);
    try {
      return publicRequest(goals.createRequest(userId, body.kind, goalId, proposed, nowIso()));
    } catch (err) {
      if (err instanceof Error && "code" in err && String(err.code).startsWith("SQLITE_CONSTRAINT")) {
        throw new GoalServiceError(409, "This goal already has a change waiting for your adviser.");
      }
      throw err;
    }
  }

  function withdrawChange(userId: string, requestId: string) {
    if (!goals.withdrawRequest(userId, requestId)) throw new GoalServiceError(404, "Change not found.");
  }

  function currentMeeting(userId: string): MeetingRecord {
    const meeting = goals.nextMeeting(userId, today());
    if (!meeting) throw new GoalServiceError(404, "You have no upcoming adviser meeting.");
    return meeting;
  }

  function startPrep(userId: string): Meeting {
    const meeting = currentMeeting(userId);
    goals.startPrep(meeting.id, nowIso());
    return toMeeting(currentMeeting(userId));
  }

  function completePrep(userId: string, questions: string[]): Meeting {
    const meeting = currentMeeting(userId);
    goals.completePrep(meeting.id, questions, nowIso());
    return toMeeting(currentMeeting(userId));
  }

  function holdingLabels(p: Portfolio, ids: readonly string[]): string[] {
    const labels = new Map<string, string>([
      ...p.fixedDeposits.map((h) => [h.id, h.maskedNumber] as const),
      ...p.recurringDeposits.map((h) => [h.id, h.maskedNumber] as const),
      ...p.mutualFunds.map((h) => [h.id, h.fundName] as const),
    ]);
    return ids.map((id) => labels.get(id) ?? "Closed holding");
  }

  function adviserQueue(): AdviserQueue {
    const day = today();
    const horizon = addDaysIso(day, UPCOMING_MEETING_DAYS);
    const clients = goals
      .customersWithActivity()
      .map((customerId) => {
        const user = users.findById(customerId);
        if (!user || user.role !== "customer") return undefined;
        const holdings = portfolio.forUser(customerId);
        const records = goals.listGoals(customerId);
        const meeting = goals.nextMeeting(customerId, day);
        const pendingChanges: AdviserChange[] = goals.pendingRequests(customerId).map((r) => {
          const current = r.goalId ? records.find((g) => g.id === r.goalId) : undefined;
          return {
            request: publicRequest(r),
            current: current
              ? {
                  name: current.name,
                  targetAmount: current.targetAmount,
                  targetDate: current.targetDate,
                  holdingIds: current.holdingIds,
                }
              : null,
            proposedHoldings: holdingLabels(holdings, r.proposed.holdingIds),
            currentHoldings: current ? holdingLabels(holdings, current.holdingIds) : [],
          };
        });
        return {
          customer: { id: user.id, name: user.name },
          meeting: meeting ? toMeeting(meeting) : null,
          goalCount: records.length,
          goalsNeedingReview: records.filter(
            (g) => g.lastReviewedAt <= addMonthsIso(day, -GOAL_REVIEW_MONTHS),
          ).length,
          pendingChanges,
        };
      })
      .filter((c) => c !== undefined)
      // Soonest meeting first; clients without a meeting last.
      .sort((a, b) => (a.meeting?.scheduledFor ?? "9999").localeCompare(b.meeting?.scheduledFor ?? "9999"));

    const upcoming = clients.flatMap((c) =>
      c.meeting && c.meeting.scheduledFor <= horizon ? [c.meeting] : [],
    );
    return {
      asAt: day,
      clients,
      metrics: {
        meetingsUpcoming: upcoming.length,
        prepCompleted: upcoming.filter((m) => m.prep.status === "completed").length,
        pendingChanges: clients.reduce((n, c) => n + c.pendingChanges.length, 0),
        medianPrepSeconds: median(upcoming.flatMap((m) => (m.prep.seconds === null ? [] : [m.prep.seconds]))),
      },
    };
  }

  function decide(adviserId: string, requestId: string, decision: "approve" | "reject", note?: string) {
    const request = goals.getRequest(requestId);
    if (!request || request.status !== "pending") throw new GoalServiceError(404, "Change not found.");
    if (decision === "approve" && request.kind !== "reconfirm") {
      // Holdings may have closed or been earmarked elsewhere since the client asked.
      const owned = portfolioIds(portfolio.forUser(request.userId));
      if (!request.proposed.holdingIds.every((id) => owned.has(id))) {
        throw new GoalServiceError(
          409,
          "A holding in this change no longer exists. Reject it and ask the client.",
        );
      }
    }
    try {
      const decided = goals.decide(requestId, decision, adviserId, note || null, today(), nowIso());
      if (!decided) throw new GoalServiceError(404, "Change not found.");
      return publicRequest(decided);
    } catch (err) {
      if (err instanceof GoalServiceError) throw err;
      if (err instanceof AllocationConflictError) {
        throw new GoalServiceError(409, "A holding in this change is already set aside for another goal.");
      }
      throw err;
    }
  }

  /** Nightly job: re-project every goal so "as at" dates and "what's changed" stay current. */
  function refreshAll(): number {
    const day = today();
    let count = 0;
    for (const userId of goals.goalOwners()) {
      const holdings = portfolio.forUser(userId);
      for (const goal of goals.listGoals(userId)) {
        snapshot(goal, holdings, day);
        count += 1;
      }
    }
    return count;
  }

  /**
   * Demo data for the sample customer: two adviser-confirmed goals (one overdue for review), a
   * snapshot from a month ago so "what's changed" has something to say, and a meeting next week.
   */
  function seedDemoIfEmpty(userId: string): boolean {
    if (goals.hasGoalsOrRequests(userId)) return false;
    const day = today();
    const p = portfolio.forUser(userId);
    const [fdSoon, fdLater] = p.fixedDeposits;
    const [mf1, mf2, mf3] = p.mutualFunds;
    const [rd] = p.recurringDeposits;
    const ids = (...items: Array<{ id: string } | undefined>) => items.flatMap((i) => (i ? [i.id] : []));

    const education = goals.seedGoal(
      userId,
      {
        name: "Child's higher education",
        targetAmount: 1_500_000,
        targetDate: addMonthsIso(day, 120),
        holdingIds: ids(mf1, mf2, rd),
      },
      addMonthsIso(day, -2),
    );
    goals.seedGoal(
      userId,
      {
        name: "Home down payment",
        targetAmount: 250_000,
        targetDate: addMonthsIso(day, 36),
        holdingIds: ids(fdSoon, fdLater, mf3),
      },
      addMonthsIso(day, -14),
    );

    // A month ago the education goal's funds were worth a little less (SAMPLE market move).
    const record = goals.getGoal(userId, education);
    if (record) {
      const now = snapshot(record, p, day);
      goals.saveSnapshot(education, {
        ...now,
        asAt: addDaysIso(day, -30),
        allocatedValue: now.allocatedValue - 6_500,
        adverse: Math.round(now.adverse * 0.97),
        central: Math.round(now.central * 0.97),
        favourable: Math.round(now.favourable * 0.97),
      });
    }
    goals.scheduleMeeting(userId, addDaysIso(day, 7));
    return true;
  }

  return {
    overview,
    submitChange,
    withdrawChange,
    startPrep,
    completePrep,
    adviserQueue,
    decide,
    refreshAll,
    seedDemoIfEmpty,
  };
}
