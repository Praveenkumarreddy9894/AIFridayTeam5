import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import Database from "better-sqlite3";
import {
  goalValuesSchema,
  type ChangeKind,
  type ChangeRequest,
  type ChangeStatus,
  type GoalValues,
} from "@app/shared";

/**
 * Goals, the holdings earmarked to them, adviser-validated change requests, daily projection
 * snapshots and adviser meetings (with the client's prep). Same SQLite file as users and holdings.
 * Every customer-facing query is scoped by user_id; parameterised SQL only.
 */

export type GoalRecord = GoalValues & { id: string; userId: string; lastReviewedAt: string };

export type Snapshot = {
  asAt: string;
  allocatedValue: number;
  adverse: number;
  central: number;
  favourable: number;
  targetAmount: number;
  targetDate: string;
  status: "on_track" | "behind";
};

export type MeetingRecord = {
  id: string;
  customerId: string;
  scheduledFor: string;
  prepStartedAt: string | null;
  prepCompletedAt: string | null;
  prepSeconds: number | null;
  questions: string[];
};

export type StoredChangeRequest = ChangeRequest & { userId: string };

/** A holding is already earmarked to another goal (enforced by the primary key on goal_holdings). */
export class AllocationConflictError extends Error {
  constructor() {
    super("A holding is already set aside for another goal.");
    this.name = "AllocationConflictError";
  }
}

export type GoalStore = {
  listGoals(userId: string): GoalRecord[];
  getGoal(userId: string, goalId: string): GoalRecord | undefined;
  /** Holdings earmarked to the user's goals, optionally ignoring one goal. */
  allocatedHoldingIds(userId: string, exceptGoalId?: string): Set<string>;
  pendingRequests(userId: string): StoredChangeRequest[];
  /** Approved or rejected requests decided on or after `sinceIso`. */
  recentDecisions(userId: string, sinceIso: string): StoredChangeRequest[];
  getRequest(requestId: string): StoredChangeRequest | undefined;
  allPendingRequests(): StoredChangeRequest[];
  createRequest(
    userId: string,
    kind: ChangeKind,
    goalId: string | null,
    proposed: GoalValues,
    nowIso: string,
  ): StoredChangeRequest;
  /** Withdraws the user's own pending request. False when there is none to withdraw. */
  withdrawRequest(userId: string, requestId: string): boolean;
  /**
   * Applies (approve) or closes (reject) a pending request in one transaction. On approval the goal
   * record and its earmarked holdings change, and the goal counts as reviewed today.
   */
  decide(
    requestId: string,
    decision: "approve" | "reject",
    adviserId: string,
    note: string | null,
    today: string,
    nowIso: string,
  ): StoredChangeRequest | undefined;
  saveSnapshot(goalId: string, snapshot: Snapshot): void;
  /** The latest snapshot on or before the given date. */
  snapshotOnOrBefore(goalId: string, date: string): Snapshot | undefined;
  /** The earliest snapshot strictly before the given date. */
  earliestSnapshotBefore(goalId: string, date: string): Snapshot | undefined;
  /** The customer's next meeting on or after `today`. */
  nextMeeting(customerId: string, today: string): MeetingRecord | undefined;
  startPrep(meetingId: string, nowIso: string): void;
  completePrep(meetingId: string, questions: string[], nowIso: string): void;
  /** Customers with goals, change requests or meetings: the adviser's book. */
  customersWithActivity(): string[];
  goalOwners(): string[];
  /** Inserts a goal directly as already reviewed (demo seeding only). */
  seedGoal(userId: string, values: GoalValues, lastReviewedAt: string): string;
  scheduleMeeting(customerId: string, scheduledFor: string): string;
  hasGoalsOrRequests(userId: string): boolean;
  close(): void;
};

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS goals (
    id               TEXT PRIMARY KEY,
    user_id          TEXT NOT NULL,
    name             TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
    target_amount    INTEGER NOT NULL CHECK (target_amount > 0),
    target_date      TEXT NOT NULL CHECK (date(target_date) = target_date),
    last_reviewed_at TEXT NOT NULL CHECK (date(last_reviewed_at) = last_reviewed_at),
    created_at       TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS goals_user ON goals (user_id);

  -- A holding is earmarked to at most one goal: the primary key enforces it.
  CREATE TABLE IF NOT EXISTS goal_holdings (
    holding_id TEXT PRIMARY KEY,
    goal_id    TEXT NOT NULL,
    user_id    TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS goal_holdings_goal ON goal_holdings (goal_id);

  CREATE TABLE IF NOT EXISTS goal_change_requests (
    id            TEXT PRIMARY KEY,
    user_id       TEXT NOT NULL,
    goal_id       TEXT,
    kind          TEXT NOT NULL CHECK (kind IN ('create', 'update', 'reconfirm')),
    proposed_json TEXT NOT NULL,
    status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    adviser_note  TEXT,
    decided_by    TEXT,
    submitted_at  TEXT NOT NULL,
    decided_at    TEXT
  );
  CREATE INDEX IF NOT EXISTS goal_change_requests_user ON goal_change_requests (user_id, status);
  -- At most one pending change per existing goal.
  CREATE UNIQUE INDEX IF NOT EXISTS goal_change_requests_one_pending
    ON goal_change_requests (goal_id) WHERE status = 'pending' AND goal_id IS NOT NULL;

  CREATE TABLE IF NOT EXISTS goal_snapshots (
    goal_id         TEXT NOT NULL,
    as_at           TEXT NOT NULL CHECK (date(as_at) = as_at),
    allocated_value INTEGER NOT NULL,
    adverse         INTEGER NOT NULL,
    central         INTEGER NOT NULL,
    favourable      INTEGER NOT NULL,
    target_amount   INTEGER NOT NULL,
    target_date     TEXT NOT NULL,
    status          TEXT NOT NULL CHECK (status IN ('on_track', 'behind')),
    PRIMARY KEY (goal_id, as_at)
  );

  CREATE TABLE IF NOT EXISTS meetings (
    id                TEXT PRIMARY KEY,
    customer_id       TEXT NOT NULL,
    scheduled_for     TEXT NOT NULL CHECK (date(scheduled_for) = scheduled_for),
    prep_started_at   TEXT,
    prep_completed_at TEXT,
    prep_seconds      INTEGER,
    questions_json    TEXT NOT NULL DEFAULT '[]'
  );
  CREATE INDEX IF NOT EXISTS meetings_customer ON meetings (customer_id, scheduled_for);
`;

type GoalRow = {
  id: string;
  user_id: string;
  name: string;
  target_amount: number;
  target_date: string;
  last_reviewed_at: string;
};
type RequestRow = {
  id: string;
  user_id: string;
  goal_id: string | null;
  kind: ChangeKind;
  proposed_json: string;
  status: ChangeStatus;
  adviser_note: string | null;
  submitted_at: string;
  decided_at: string | null;
};
type SnapshotRow = {
  as_at: string;
  allocated_value: number;
  adverse: number;
  central: number;
  favourable: number;
  target_amount: number;
  target_date: string;
  status: "on_track" | "behind";
};
type MeetingRow = {
  id: string;
  customer_id: string;
  scheduled_for: string;
  prep_started_at: string | null;
  prep_completed_at: string | null;
  prep_seconds: number | null;
  questions_json: string;
};

const toRequest = (r: RequestRow): StoredChangeRequest => ({
  id: r.id,
  userId: r.user_id,
  goalId: r.goal_id,
  kind: r.kind,
  // Written by this store from validated input; parsed again so a hand-edited row can't slip through.
  proposed: goalValuesSchema.parse(JSON.parse(r.proposed_json)),
  status: r.status,
  submittedAt: r.submitted_at,
  decidedAt: r.decided_at,
  adviserNote: r.adviser_note,
});

const toSnapshot = (r: SnapshotRow): Snapshot => ({
  asAt: r.as_at,
  allocatedValue: r.allocated_value,
  adverse: r.adverse,
  central: r.central,
  favourable: r.favourable,
  targetAmount: r.target_amount,
  targetDate: r.target_date,
  status: r.status,
});

const toMeeting = (r: MeetingRow): MeetingRecord => {
  const questions: unknown = JSON.parse(r.questions_json);
  return {
    id: r.id,
    customerId: r.customer_id,
    scheduledFor: r.scheduled_for,
    prepStartedAt: r.prep_started_at,
    prepCompletedAt: r.prep_completed_at,
    prepSeconds: r.prep_seconds,
    questions: Array.isArray(questions) ? questions.filter((q): q is string => typeof q === "string") : [],
  };
};

const isConstraintError = (err: unknown) =>
  err instanceof Error && "code" in err && String(err.code).startsWith("SQLITE_CONSTRAINT");

export function openGoalStore(databasePath: string): GoalStore {
  if (databasePath !== ":memory:") mkdirSync(dirname(databasePath), { recursive: true });
  const db = new Database(databasePath);
  db.pragma("journal_mode = WAL");
  db.exec(SCHEMA);

  const goalsByUser = db.prepare<[string], GoalRow>(
    "SELECT id, user_id, name, target_amount, target_date, last_reviewed_at FROM goals WHERE user_id = ? ORDER BY target_date, id",
  );
  const goalById = db.prepare<[string, string], GoalRow>(
    "SELECT id, user_id, name, target_amount, target_date, last_reviewed_at FROM goals WHERE user_id = ? AND id = ?",
  );
  const holdingsByGoal = db.prepare<[string], { holding_id: string }>(
    "SELECT holding_id FROM goal_holdings WHERE goal_id = ? ORDER BY holding_id",
  );
  const holdingsByUser = db.prepare<[string], { holding_id: string; goal_id: string }>(
    "SELECT holding_id, goal_id FROM goal_holdings WHERE user_id = ?",
  );
  const insertGoal = db.prepare<[string, string, string, number, string, string]>(
    "INSERT INTO goals (id, user_id, name, target_amount, target_date, last_reviewed_at) VALUES (?, ?, ?, ?, ?, ?)",
  );
  const updateGoal = db.prepare<[string, number, string, string, string]>(
    "UPDATE goals SET name = ?, target_amount = ?, target_date = ?, last_reviewed_at = ? WHERE id = ?",
  );
  const markReviewed = db.prepare<[string, string]>("UPDATE goals SET last_reviewed_at = ? WHERE id = ?");
  const clearHoldings = db.prepare<[string]>("DELETE FROM goal_holdings WHERE goal_id = ?");
  const insertHolding = db.prepare<[string, string, string]>(
    "INSERT INTO goal_holdings (holding_id, goal_id, user_id) VALUES (?, ?, ?)",
  );

  const requestColumns =
    "id, user_id, goal_id, kind, proposed_json, status, adviser_note, submitted_at, decided_at";
  const pendingByUser = db.prepare<[string], RequestRow>(
    `SELECT ${requestColumns} FROM goal_change_requests WHERE user_id = ? AND status = 'pending' ORDER BY submitted_at, id`,
  );
  const allPending = db.prepare<[], RequestRow>(
    `SELECT ${requestColumns} FROM goal_change_requests WHERE status = 'pending' ORDER BY submitted_at, id`,
  );
  const decidedSince = db.prepare<[string, string], RequestRow>(
    `SELECT ${requestColumns} FROM goal_change_requests
     WHERE user_id = ? AND status <> 'pending' AND decided_at >= ? ORDER BY decided_at DESC, id`,
  );
  const requestById = db.prepare<[string], RequestRow>(
    `SELECT ${requestColumns} FROM goal_change_requests WHERE id = ?`,
  );
  const insertRequest = db.prepare<[string, string, string | null, ChangeKind, string, string]>(
    `INSERT INTO goal_change_requests (id, user_id, goal_id, kind, proposed_json, submitted_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  const withdraw = db.prepare<[string, string]>(
    "DELETE FROM goal_change_requests WHERE id = ? AND user_id = ? AND status = 'pending'",
  );
  const closeRequest = db.prepare<[ChangeStatus, string | null, string, string, string]>(
    `UPDATE goal_change_requests SET status = ?, adviser_note = ?, decided_by = ?, decided_at = ?
     WHERE id = ? AND status = 'pending'`,
  );
  const linkRequestGoal = db.prepare<[string, string]>(
    "UPDATE goal_change_requests SET goal_id = ? WHERE id = ?",
  );

  const upsertSnapshot = db.prepare<
    [string, string, number, number, number, number, number, string, "on_track" | "behind"]
  >(
    `INSERT OR REPLACE INTO goal_snapshots
       (goal_id, as_at, allocated_value, adverse, central, favourable, target_amount, target_date, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const snapshotColumns =
    "as_at, allocated_value, adverse, central, favourable, target_amount, target_date, status";
  const latestOnOrBefore = db.prepare<[string, string], SnapshotRow>(
    `SELECT ${snapshotColumns} FROM goal_snapshots WHERE goal_id = ? AND as_at <= ? ORDER BY as_at DESC LIMIT 1`,
  );
  const earliestBefore = db.prepare<[string, string], SnapshotRow>(
    `SELECT ${snapshotColumns} FROM goal_snapshots WHERE goal_id = ? AND as_at < ? ORDER BY as_at LIMIT 1`,
  );

  const meetingColumns =
    "id, customer_id, scheduled_for, prep_started_at, prep_completed_at, prep_seconds, questions_json";
  const nextMeetingStmt = db.prepare<[string, string], MeetingRow>(
    `SELECT ${meetingColumns} FROM meetings WHERE customer_id = ? AND scheduled_for >= ? ORDER BY scheduled_for, id LIMIT 1`,
  );
  const meetingById = db.prepare<[string], MeetingRow>(`SELECT ${meetingColumns} FROM meetings WHERE id = ?`);
  const startPrepStmt = db.prepare<[string, string]>(
    "UPDATE meetings SET prep_started_at = ? WHERE id = ? AND prep_started_at IS NULL",
  );
  const completePrepStmt = db.prepare<[string, number | null, string, string]>(
    `UPDATE meetings SET
       prep_completed_at = COALESCE(prep_completed_at, ?),
       prep_seconds = COALESCE(prep_seconds, ?),
       questions_json = ?
     WHERE id = ?`,
  );
  const insertMeeting = db.prepare<[string, string, string]>(
    "INSERT INTO meetings (id, customer_id, scheduled_for) VALUES (?, ?, ?)",
  );

  const activeCustomers = db.prepare<[], { user_id: string }>(`
    SELECT user_id FROM goals
    UNION SELECT user_id FROM goal_change_requests
    UNION SELECT customer_id AS user_id FROM meetings
  `);
  const owners = db.prepare<[], { user_id: string }>("SELECT DISTINCT user_id FROM goals");
  const anyGoalOrRequest = db.prepare<[string, string], { n: number }>(`
    SELECT (SELECT count(*) FROM goals WHERE user_id = ?)
         + (SELECT count(*) FROM goal_change_requests WHERE user_id = ?) AS n
  `);

  const toGoal = (r: GoalRow): GoalRecord => ({
    id: r.id,
    userId: r.user_id,
    name: r.name,
    targetAmount: r.target_amount,
    targetDate: r.target_date,
    lastReviewedAt: r.last_reviewed_at,
    holdingIds: holdingsByGoal.all(r.id).map((h) => h.holding_id),
  });

  const setHoldings = (goalId: string, userId: string, holdingIds: readonly string[]) => {
    clearHoldings.run(goalId);
    for (const h of holdingIds) insertHolding.run(h, goalId, userId);
  };

  const decideTx = db.transaction(
    (
      request: StoredChangeRequest,
      decision: "approve" | "reject",
      adviserId: string,
      note: string | null,
      today: string,
      nowIso: string,
    ) => {
      if (decision === "approve") {
        const { proposed, userId } = request;
        if (request.kind === "create") {
          const goalId = crypto.randomUUID();
          insertGoal.run(goalId, userId, proposed.name, proposed.targetAmount, proposed.targetDate, today);
          setHoldings(goalId, userId, proposed.holdingIds);
          linkRequestGoal.run(goalId, request.id);
        } else if (request.goalId) {
          if (request.kind === "update") {
            updateGoal.run(proposed.name, proposed.targetAmount, proposed.targetDate, today, request.goalId);
            setHoldings(request.goalId, userId, proposed.holdingIds);
          } else {
            markReviewed.run(today, request.goalId);
          }
        }
      }
      closeRequest.run(decision === "approve" ? "approved" : "rejected", note, adviserId, nowIso, request.id);
    },
  );

  return {
    listGoals: (userId) => goalsByUser.all(userId).map(toGoal),
    getGoal(userId, goalId) {
      const row = goalById.get(userId, goalId);
      return row ? toGoal(row) : undefined;
    },
    allocatedHoldingIds(userId, exceptGoalId) {
      return new Set(
        holdingsByUser
          .all(userId)
          .filter((h) => h.goal_id !== exceptGoalId)
          .map((h) => h.holding_id),
      );
    },
    pendingRequests: (userId) => pendingByUser.all(userId).map(toRequest),
    recentDecisions: (userId, sinceIso) => decidedSince.all(userId, sinceIso).map(toRequest),
    getRequest(requestId) {
      const row = requestById.get(requestId);
      return row ? toRequest(row) : undefined;
    },
    allPendingRequests: () => allPending.all().map(toRequest),
    createRequest(userId, kind, goalId, proposed, nowIso) {
      const requestId = crypto.randomUUID();
      insertRequest.run(requestId, userId, goalId, kind, JSON.stringify(proposed), nowIso);
      const created = requestById.get(requestId);
      if (!created) throw new Error("change request was not stored");
      return toRequest(created);
    },
    withdrawRequest: (userId, requestId) => withdraw.run(requestId, userId).changes === 1,
    decide(requestId, decision, adviserId, note, today, nowIso) {
      const request = requestById.get(requestId);
      if (!request || request.status !== "pending") return undefined;
      try {
        decideTx(toRequest(request), decision, adviserId, note, today, nowIso);
      } catch (err) {
        if (isConstraintError(err)) throw new AllocationConflictError();
        throw err;
      }
      const decided = requestById.get(requestId);
      return decided ? toRequest(decided) : undefined;
    },
    saveSnapshot(goalId, s) {
      upsertSnapshot.run(
        goalId,
        s.asAt,
        s.allocatedValue,
        s.adverse,
        s.central,
        s.favourable,
        s.targetAmount,
        s.targetDate,
        s.status,
      );
    },
    snapshotOnOrBefore(goalId, date) {
      const row = latestOnOrBefore.get(goalId, date);
      return row ? toSnapshot(row) : undefined;
    },
    earliestSnapshotBefore(goalId, date) {
      const row = earliestBefore.get(goalId, date);
      return row ? toSnapshot(row) : undefined;
    },
    nextMeeting(customerId, today) {
      const row = nextMeetingStmt.get(customerId, today);
      return row ? toMeeting(row) : undefined;
    },
    startPrep(meetingId, nowIso) {
      startPrepStmt.run(nowIso, meetingId);
    },
    completePrep(meetingId, questions, nowIso) {
      const row = meetingById.get(meetingId);
      if (!row) return;
      const started = row.prep_started_at ?? nowIso;
      const seconds = Math.max(0, Math.round((Date.parse(nowIso) - Date.parse(started)) / 1000));
      completePrepStmt.run(nowIso, seconds, JSON.stringify(questions), meetingId);
    },
    customersWithActivity: () => activeCustomers.all().map((r) => r.user_id),
    goalOwners: () => owners.all().map((r) => r.user_id),
    seedGoal(userId, values, lastReviewedAt) {
      const goalId = crypto.randomUUID();
      db.transaction(() => {
        insertGoal.run(goalId, userId, values.name, values.targetAmount, values.targetDate, lastReviewedAt);
        setHoldings(goalId, userId, values.holdingIds);
      })();
      return goalId;
    },
    scheduleMeeting(customerId, scheduledFor) {
      const meetingId = crypto.randomUUID();
      insertMeeting.run(meetingId, customerId, scheduledFor);
      return meetingId;
    },
    hasGoalsOrRequests: (userId) => (anyGoalOrRequest.get(userId, userId)?.n ?? 0) > 0,
    close() {
      db.close();
    },
  };
}
