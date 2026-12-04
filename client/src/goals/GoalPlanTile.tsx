import type { ReactNode } from "react";
import { CalendarClock, CheckCircle2, Repeat, TriangleAlert, Wallet } from "lucide-react";
import { goalPath, holdingsFor, planGoal, yearsUntil, type Goal, type Portfolio } from "@app/shared";
import { Tile } from "@/components/Tile";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { GoalPathChart } from "@/goals/GoalPathChart";
import {
  ADVERSE_OK,
  ADVERSE_SHORT,
  ASSUMPTIONS_FOOTNOTE,
  DISCUSS_WITH_ADVISER,
  GAP_DATE_BODY,
  GAP_DATE_TITLE,
  GAP_DISCLAIMER,
  GAP_INTRO,
  GAP_LUMP_BODY,
  GAP_LUMP_TITLE,
  GAP_MONTHLY_BODY,
  GAP_MONTHLY_TITLE,
  ON_TRACK_SUMMARY,
  STATUS_LABEL,
} from "@/goals/wording";
import { ProjectionChart } from "@/portfolio/ProjectionChart";

/**
 * Opened by "Show projection": the goal's path to its target and, when the central scenario falls
 * short, what it would take to close the gap (more each month, a one-time top-up, or more time).
 */
export function GoalPlanTile({ goal, portfolio, asAt }: { goal: Goal; portfolio: Portfolio; asAt: string }) {
  const path = goalPath(portfolio, goal, asAt);
  const behind = path.shortfall > 0;

  return (
    <Tile
      id="goal-plan"
      tabIndex={-1}
      aria-label={`Projection: ${goal.name}`}
      span="4x1"
      tag="Projection · central scenario"
      title={`Projection: ${goal.name}`}
      action={
        <Badge variant={behind ? "warning" : "success"}>
          {behind ? <TriangleAlert aria-hidden /> : <CheckCircle2 aria-hidden />}
          {STATUS_LABEL[behind ? "behind" : "on_track"]}
        </Badge>
      }
    >
      {behind ? (
        <section aria-labelledby="gap-heading" className="flex flex-col gap-3">
          <h3 id="gap-heading" className="text-sm font-semibold">
            What it would take to reach your target
          </h3>
          <p className="text-sm text-ink2">{GAP_INTRO(path.shortfall)}</p>
          <ul className="grid gap-3 md:grid-cols-3" aria-label="Ways to close the gap">
            <Option
              icon={<Repeat className="size-4" />}
              swatch="bg-plan-monthly"
              title={GAP_MONTHLY_TITLE(path.extraMonthly)}
              body={GAP_MONTHLY_BODY(goal.targetDate, path.savingsRatePct)}
            />
            <Option
              icon={<Wallet className="size-4" />}
              swatch="bg-plan-lump"
              title={GAP_LUMP_TITLE(path.extraLumpSum)}
              body={GAP_LUMP_BODY(goal.targetDate, path.savingsRatePct)}
            />
            <Option
              icon={<CalendarClock className="size-4" />}
              title={GAP_DATE_TITLE(path.reachedOn)}
              body={GAP_DATE_BODY(path.reachedOn)}
            />
          </ul>
          <p className="text-xs text-muted-foreground">
            {GAP_DISCLAIMER} {DISCUSS_WITH_ADVISER}.
          </p>
        </section>
      ) : (
        <div className="flex flex-col gap-1 rounded-xl border border-line2 bg-sunk p-4 text-sm">
          <p className="font-semibold">{ON_TRACK_SUMMARY(path.buffer)}</p>
          <p className="text-ink2">
            {path.adverseAtGoal < path.target ? ADVERSE_SHORT(path.target - path.adverseAtGoal) : ADVERSE_OK}
          </p>
        </div>
      )}

      <GoalPathChart path={path} goalName={goal.name} />

      <details className="rounded-lg border border-line2 bg-sunk">
        <summary className="cursor-pointer rounded-lg px-3 py-2 text-xs font-medium text-ink2">
          See the current path by product (FD, mutual funds, RD)
        </summary>
        <div className="p-3">
          <ProjectionChart
            plan={planGoal(
              holdingsFor(portfolio, goal.holdingIds, "central"),
              goal.targetAmount,
              yearsUntil(goal.targetDate, asAt),
            )}
          />
        </div>
      </details>

      <p className="text-xs text-muted-foreground">
        Only the holdings set aside for this goal are included. {ASSUMPTIONS_FOOTNOTE}
      </p>
    </Tile>
  );
}

function Option({
  icon,
  swatch,
  title,
  body,
}: {
  icon: ReactNode;
  swatch?: string;
  title: string;
  body: string;
}) {
  return (
    <li className="flex flex-col gap-2 rounded-xl border border-line2 bg-sunk p-4">
      <div className="flex items-center gap-2">
        <span
          aria-hidden
          className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-acc-soft text-acc-ink"
        >
          {icon}
        </span>
        {swatch && (
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span aria-hidden className={cn("h-0.5 w-4 rounded-full", swatch)} /> on the chart
          </span>
        )}
      </div>
      <span className="text-base font-semibold leading-tight">{title}</span>
      <span className="text-xs text-muted-foreground">{body}</span>
    </li>
  );
}
