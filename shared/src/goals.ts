import { z } from "zod";

/** A goal not reviewed by the adviser for this many months prompts the client to refresh it (component 03). */
export const GOAL_REVIEW_MONTHS = 12;
/** Pre-meeting prep: at most this many questions for the adviser, each at most this long (component 07). */
export const PREP_MAX_QUESTIONS = 5;
export const PREP_QUESTION_MAX_LENGTH = 500;
/** A goal date must be at least a month and at most 40 years away. */
export const GOAL_MIN_MONTHS_AHEAD = 1;
export const GOAL_MAX_YEARS_AHEAD = 40;
export const GOAL_MIN_AMOUNT = 10_000;
export const GOAL_MAX_AMOUNT = 1_000_000_000;

const id = z.string().min(1).max(64);
const rupees = z.number().nonnegative();
const isoDate = z.iso.date();

/** What the client proposes for a goal: name, target, date, and the holdings earmarked to it (component 02). */
export const goalValuesSchema = z.object({
  name: z.string().trim().min(2, "Give the goal a name").max(60, "Keep the name under 60 characters"),
  targetAmount: z
    .number({ error: "Enter the target as a number" })
    .int("Use whole rupees")
    .min(GOAL_MIN_AMOUNT, "Target must be at least ₹10,000")
    .max(GOAL_MAX_AMOUNT, "Target can be at most ₹100 crore"),
  targetDate: isoDate,
  holdingIds: z
    .array(id)
    .max(50)
    .refine((ids) => new Set(ids).size === ids.length, "A holding is listed twice"),
});
export type GoalValues = z.infer<typeof goalValuesSchema>;

/**
 * POST /api/goals/changes. Nothing changes the goal record directly: every create, update or
 * "still correct" confirmation waits for the adviser (component 04).
 */
export const goalChangeBodySchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("create"), goal: goalValuesSchema }),
  z.object({ kind: z.literal("update"), goalId: id, goal: goalValuesSchema }),
  z.object({ kind: z.literal("reconfirm"), goalId: id }),
]);
export type GoalChangeBody = z.infer<typeof goalChangeBodySchema>;

export const changeKindSchema = z.enum(["create", "update", "reconfirm"]);
export type ChangeKind = z.infer<typeof changeKindSchema>;
export const changeStatusSchema = z.enum(["pending", "approved", "rejected"]);
export type ChangeStatus = z.infer<typeof changeStatusSchema>;

export const changeRequestSchema = z.object({
  id,
  kind: changeKindSchema,
  goalId: id.nullable(),
  proposed: goalValuesSchema,
  status: changeStatusSchema,
  submittedAt: z.iso.datetime(),
  decidedAt: z.iso.datetime().nullable(),
  adviserNote: z.string().nullable(),
});
export type ChangeRequest = z.infer<typeof changeRequestSchema>;

export const goalStatusSchema = z.enum(["on_track", "behind"]);

export const goalProjectionSchema = z.object({
  allocatedValue: rupees,
  adverse: rupees,
  central: rupees,
  favourable: rupees,
  status: goalStatusSchema,
});

/** One plain-English "what's changed" item (component 06); the wording lives in the client's approved library. */
export const goalChangeItemSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("value"), from: rupees, to: rupees }),
  z.object({ kind: z.literal("central"), from: rupees, to: rupees }),
  z.object({ kind: z.literal("target"), from: rupees, to: rupees }),
  z.object({ kind: z.literal("date"), from: isoDate, to: isoDate }),
  z.object({ kind: z.literal("status"), from: goalStatusSchema, to: goalStatusSchema }),
]);
export type GoalChangeItem = z.infer<typeof goalChangeItemSchema>;

export const goalSchema = goalValuesSchema.extend({
  id,
  /** Date the adviser last confirmed this goal. */
  lastReviewedAt: isoDate,
  needsReview: z.boolean(),
  projection: goalProjectionSchema,
  whatsChanged: z.object({ since: isoDate, items: z.array(goalChangeItemSchema) }).nullable(),
  pendingChange: changeRequestSchema.nullable(),
});
export type Goal = z.infer<typeof goalSchema>;

export const prepStatusSchema = z.enum(["not_started", "in_progress", "completed"]);
export type PrepStatus = z.infer<typeof prepStatusSchema>;

export const meetingSchema = z.object({
  id,
  scheduledFor: isoDate,
  prep: z.object({
    status: prepStatusSchema,
    startedAt: z.iso.datetime().nullable(),
    completedAt: z.iso.datetime().nullable(),
    /** Seconds from opening prep to first sending it: the "prep effort" KPI. */
    seconds: z.number().int().nonnegative().nullable(),
    questions: z.array(z.string()),
  }),
});
export type Meeting = z.infer<typeof meetingSchema>;

/** GET /api/goals: the signed-in customer's goals, as at the latest projection. */
export const goalsOverviewSchema = z.object({
  asAt: isoDate,
  goals: z.array(goalSchema),
  pendingNewGoals: z.array(changeRequestSchema),
  /** Adviser decisions in the last 30 days, so a rejection and its note reach the client. */
  recentDecisions: z.array(changeRequestSchema),
  meeting: meetingSchema.nullable(),
});
export type GoalsOverview = z.infer<typeof goalsOverviewSchema>;

/** POST /api/goals/prep/complete */
export const prepCompleteBodySchema = z.object({
  questions: z
    .array(z.string().trim().min(1).max(PREP_QUESTION_MAX_LENGTH, "Keep each question under 500 characters"))
    .max(PREP_MAX_QUESTIONS, `At most ${PREP_MAX_QUESTIONS} questions`),
});

/* ---------- Adviser (banker) side: components 04 and 08 ---------- */

export const adviserChangeSchema = z.object({
  request: changeRequestSchema,
  /** The goal as currently recorded (null for a new goal). */
  current: goalValuesSchema.nullable(),
  /** Masked labels for the holdings, e.g. "FD ••••1024". */
  proposedHoldings: z.array(z.string()),
  currentHoldings: z.array(z.string()),
});
export type AdviserChange = z.infer<typeof adviserChangeSchema>;

export const adviserClientSchema = z.object({
  customer: z.object({ id, name: z.string() }),
  meeting: meetingSchema.nullable(),
  goalCount: z.number().int().nonnegative(),
  goalsNeedingReview: z.number().int().nonnegative(),
  pendingChanges: z.array(adviserChangeSchema),
});
export type AdviserClient = z.infer<typeof adviserClientSchema>;

/** GET /api/adviser/queue */
export const adviserQueueSchema = z.object({
  asAt: isoDate,
  clients: z.array(adviserClientSchema),
  metrics: z.object({
    /** Meetings in the next 14 days. */
    meetingsUpcoming: z.number().int().nonnegative(),
    prepCompleted: z.number().int().nonnegative(),
    pendingChanges: z.number().int().nonnegative(),
    medianPrepSeconds: z.number().nonnegative().nullable(),
  }),
});
export type AdviserQueue = z.infer<typeof adviserQueueSchema>;

/** POST /api/adviser/changes/:id/decision */
export const decisionBodySchema = z.object({
  decision: z.enum(["approve", "reject"]),
  note: z.string().trim().max(300, "Keep the note under 300 characters").optional(),
});
export type DecisionBody = z.infer<typeof decisionBodySchema>;

/** yyyy-mm-dd plus whole months, clamped to the month's last day. */
export function addMonthsIso(iso: string, months: number): string {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  const first = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(d, lastDay));
  return first.toISOString().slice(0, 10);
}

/** The allowed goal dates for a given day, inclusive. */
export const goalDateBounds = (today: string) => ({
  min: addMonthsIso(today, GOAL_MIN_MONTHS_AHEAD),
  max: addMonthsIso(today, GOAL_MAX_YEARS_AHEAD * 12),
});
