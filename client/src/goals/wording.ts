import type { ChangeKind, GoalChangeItem, PrepStatus } from "@app/shared";
import { formatINR } from "@/lib/utils";
import { formatDate } from "@/portfolio/portfolioModel";

/**
 * Approved wording library: every client-facing sentence about goals, projections and changes
 * lives here, so Compliance can review it in one place. Information only: no product
 * recommendations, no "you should" (risks R1, R3). Change wording only with Compliance sign-off.
 */

export const STATUS_LABEL = { on_track: "On track*", behind: "Behind*" } as const;

export const STATUS_EXPLAINER = {
  on_track:
    "In the central scenario, the holdings set aside for this goal reach the target by the goal date.",
  behind:
    "In the central scenario, the holdings set aside for this goal fall short of the target. Your adviser can talk you through what this means.",
} as const;

export const ASSUMPTIONS_FOOTNOTE =
  "*Based on current assumptions. Projections are illustrative, not guaranteed, and not financial advice. Market-linked values can go down as well as up. Pre-tax.";

export const SCENARIO_EXPLAINER =
  "The range shows three illustrative scenarios. Adverse: mutual funds grow 4% a year and deposits renew 1 point lower. Central: 10% a year, deposits at today's rates. Favourable: 14% a year, deposits 0.5 points higher.";

export const DISCUSS_WITH_ADVISER = "Discuss with your adviser";

export const NEEDS_REVIEW = "Not reviewed with your adviser for over 12 months. Check it's still right.";

export const NO_GOALS =
  "Add the goals you're saving for, and set aside the holdings for each. Your adviser confirms them before they're used.";

export const PENDING_CONFIRMATION = "Waiting for your adviser to confirm";

export const CHANGE_KIND_LABEL: Record<ChangeKind, string> = {
  create: "New goal",
  update: "Goal change",
  reconfirm: "Still correct",
};

export const PREP_STATUS_LABEL: Record<PrepStatus, string> = {
  not_started: "Not started",
  in_progress: "In progress",
  completed: "Prep complete",
};

const moreOrLess = (from: number, to: number) =>
  `${formatINR(Math.abs(to - from))} ${to >= from ? "more" : "less"}`;

/** "What's changed" sentences (component 06). Facts only; the reason is never guessed. */
export function explainChange(item: GoalChangeItem): string {
  switch (item.kind) {
    case "value":
      return `The holdings set aside for this goal are worth ${moreOrLess(item.from, item.to)} than before.`;
    case "central":
      return `The central projection is now ${formatINR(item.to)}, ${moreOrLess(item.from, item.to)} than before.`;
    case "target":
      return `Your target changed from ${formatINR(item.from)} to ${formatINR(item.to)}, as agreed with your adviser.`;
    case "date":
      return `Your goal date moved from ${formatDate(item.from)} to ${formatDate(item.to)}, as agreed with your adviser.`;
    case "status":
      return `The goal's status changed from "${STATUS_LABEL[item.from]}" to "${STATUS_LABEL[item.to]}".`;
  }
}

export const NO_CHANGES = "No significant changes.";

/* ---------- "What it would take" (shown with a goal's projection) ---------- */

export const GAP_INTRO = (shortfall: number) =>
  `In the central scenario you're ${formatINR(shortfall)} short. Any one of these would close the gap on its own:`;

export const GAP_MONTHLY_TITLE = (amount: number) => `Save ${formatINR(amount)} more each month`;
export const GAP_MONTHLY_BODY = (targetDate: string, ratePct: number) =>
  `From now until ${formatDate(targetDate)}, assuming it earns about ${ratePct.toFixed(1)}% a year.`;

export const GAP_LUMP_TITLE = (amount: number) => `Add ${formatINR(amount)} once, today`;
export const GAP_LUMP_BODY = (targetDate: string, ratePct: number) =>
  `Left to grow until ${formatDate(targetDate)}, assuming it earns about ${ratePct.toFixed(1)}% a year.`;

export const GAP_DATE_TITLE = (reachedOn: string | null) =>
  reachedOn ? `Or allow until ${formatDate(reachedOn)}` : "Or allow more time";
export const GAP_DATE_BODY = (reachedOn: string | null) =>
  reachedOn
    ? "With nothing extra, the central projection reaches your target by then."
    : "With nothing extra, the central projection doesn't reach your target within 40 years.";

export const GAP_DISCLAIMER =
  "These are illustrations of the size of the gap, not a recommendation of any product or amount. The assumed rate is your current deposit rate. Your adviser can help you decide what suits you.";

export const ON_TRACK_SUMMARY = (buffer: number) =>
  `In the central scenario you're ${formatINR(buffer)} ahead of your target.`;
export const ADVERSE_SHORT = (amount: number) =>
  `In the adverse scenario you'd be ${formatINR(amount)} short, so it's worth keeping an eye on.`;
export const ADVERSE_OK = "Even in the adverse scenario, your target is reached.";
