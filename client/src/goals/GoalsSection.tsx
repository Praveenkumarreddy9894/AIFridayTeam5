import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarClock, CheckCircle2, Clock, History, Plus, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { type ChangeRequest, type Goal, type GoalsOverview, type Portfolio } from "@app/shared";
import { Tile } from "@/components/Tile";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatINR } from "@/lib/utils";
import { useSubmitGoalChange, useWithdrawGoalChange } from "@/goals/goalsApi";
import { ScenarioRange } from "@/goals/ScenarioRange";
import {
  ASSUMPTIONS_FOOTNOTE,
  CHANGE_KIND_LABEL,
  DISCUSS_WITH_ADVISER,
  NEEDS_REVIEW,
  NO_CHANGES,
  NO_GOALS,
  PENDING_CONFIRMATION,
  SCENARIO_EXPLAINER,
  STATUS_EXPLAINER,
  STATUS_LABEL,
  explainChange,
} from "@/goals/wording";
import { GoalPlanTile } from "@/goals/GoalPlanTile";
import { formatDate } from "@/portfolio/portfolioModel";

/** Components 01, 03, 05 and 06: one card per goal, plus the central projection for the chosen goal. */
export function GoalsSection({ overview, portfolio }: { overview: GoalsOverview; portfolio: Portfolio }) {
  const [selectedId, setSelectedId] = useState<string | undefined>(overview.goals[0]?.id);
  // Bumped by "Show projection" (not on first render) to bring the projection and its suggestions into view.
  const [reveal, setReveal] = useState(0);
  useEffect(() => {
    if (reveal === 0) return;
    const tile = document.getElementById("goal-plan");
    tile?.scrollIntoView?.({ behavior: "smooth", block: "start" });
    tile?.focus({ preventScroll: true });
  }, [reveal]);
  const selected = overview.goals.find((g) => g.id === selectedId) ?? overview.goals[0];
  const empty = overview.goals.length === 0 && overview.pendingNewGoals.length === 0;

  return (
    <>
      <Tile
        span="4x1"
        tag="Your goals"
        title="How your investments are tracking against your goals"
        action={
          <Button asChild size="sm">
            <Link to="/goals/new">
              <Plus aria-hidden /> Add a goal
            </Link>
          </Button>
        }
      >
        <RecentDecisions decisions={overview.recentDecisions} />
        {empty ? (
          <p className="text-sm text-muted-foreground">{NO_GOALS}</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2" aria-label="Goals">
            {overview.goals.map((goal) => (
              <GoalCard
                key={goal.id}
                goal={goal}
                asAt={overview.asAt}
                selected={goal.id === selected?.id}
                onSelect={() => {
                  setSelectedId(goal.id);
                  setReveal((n) => n + 1);
                }}
              />
            ))}
            {overview.pendingNewGoals.map((request) => (
              <PendingGoalCard key={request.id} request={request} />
            ))}
          </ul>
        )}
        <p className="text-xs text-muted-foreground">{ASSUMPTIONS_FOOTNOTE}</p>
        <details className="rounded-lg border border-line2 bg-sunk">
          <summary className="cursor-pointer rounded-lg px-3 py-2 text-xs font-medium text-ink2">
            How the scenario range works
          </summary>
          <p className="px-3 pb-3 text-xs text-muted-foreground">{SCENARIO_EXPLAINER}</p>
        </details>
      </Tile>

      {selected && <GoalPlanTile goal={selected} portfolio={portfolio} asAt={overview.asAt} />}
    </>
  );
}

function RecentDecisions({ decisions }: { decisions: ChangeRequest[] }) {
  if (decisions.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      {decisions.map((d) =>
        d.status === "approved" ? (
          <Alert key={d.id} variant="success" title={`Your adviser confirmed: ${d.proposed.name}`}>
            {CHANGE_KIND_LABEL[d.kind]}
            {d.decidedAt ? `, ${formatDate(d.decidedAt.slice(0, 10))}` : ""}.
          </Alert>
        ) : (
          <Alert key={d.id} title={`Your adviser didn't confirm: ${d.proposed.name}`}>
            {d.adviserNote ?? "Your adviser will discuss it with you."}
          </Alert>
        ),
      )}
    </div>
  );
}

function GoalCard({
  goal,
  asAt,
  selected,
  onSelect,
}: {
  goal: Goal;
  asAt: string;
  selected: boolean;
  onSelect: () => void;
}) {
  const submit = useSubmitGoalChange();
  const withdraw = useWithdrawGoalChange();
  const headingId = `goal-${goal.id}`;
  const { projection: p } = goal;

  const reconfirm = () =>
    submit.mutate(
      { kind: "reconfirm", goalId: goal.id },
      {
        onSuccess: () => toast.success("Sent to your adviser to confirm."),
        onError: () => toast.error("We couldn't send that. Please try again."),
      },
    );

  return (
    <li
      aria-labelledby={headingId}
      className="flex flex-col gap-3 rounded-xl border border-line2 bg-sunk p-4 data-[selected=true]:border-primary"
      data-selected={selected}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 id={headingId} className="text-sm font-semibold">
          {goal.name}
        </h3>
        <Badge variant={p.status === "on_track" ? "success" : "warning"} title={STATUS_EXPLAINER[p.status]}>
          {p.status === "on_track" ? <CheckCircle2 aria-hidden /> : <TriangleAlert aria-hidden />}
          {STATUS_LABEL[p.status]}
        </Badge>
      </div>

      {goal.needsReview && !goal.pendingChange && (
        <p className="flex items-start gap-1.5 rounded-lg bg-warn-soft px-2.5 py-2 text-xs text-warn-ink">
          <CalendarClock className="mt-px size-3.5 shrink-0" aria-hidden /> {NEEDS_REVIEW}
        </p>
      )}
      {goal.pendingChange && (
        <p className="flex items-start gap-1.5 rounded-lg bg-acc-soft px-2.5 py-2 text-xs text-acc-ink">
          <Clock className="mt-px size-3.5 shrink-0" aria-hidden />
          {CHANGE_KIND_LABEL[goal.pendingChange.kind]}: {PENDING_CONFIRMATION.toLowerCase()}.
        </p>
      )}

      <dl className="grid grid-cols-3 gap-2 text-xs">
        <div className="flex flex-col">
          <dt className="text-muted-foreground">Target</dt>
          <dd className="font-mono text-sm font-bold">{formatINR(goal.targetAmount)}</dd>
        </div>
        <div className="flex flex-col">
          <dt className="text-muted-foreground">By</dt>
          <dd className="font-mono text-sm font-bold">{formatDate(goal.targetDate)}</dd>
        </div>
        <div className="flex flex-col">
          <dt className="text-muted-foreground">Set aside today</dt>
          <dd className="font-mono text-sm font-bold">{formatINR(p.allocatedValue)}</dd>
        </div>
      </dl>

      <ScenarioRange
        adverse={p.adverse}
        central={p.central}
        favourable={p.favourable}
        target={goal.targetAmount}
      />
      <p className="text-xs text-muted-foreground">{STATUS_EXPLAINER[p.status]}</p>

      <details className="rounded-lg border border-line2 bg-raise">
        <summary className="flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-ink2">
          <History className="size-3.5" aria-hidden />
          {goal.whatsChanged
            ? `What's changed since ${formatDate(goal.whatsChanged.since)}`
            : "What's changed"}
        </summary>
        <ul className="flex list-disc flex-col gap-1 px-3 pb-3 pl-7 text-xs">
          {goal.whatsChanged && goal.whatsChanged.items.length > 0 ? (
            goal.whatsChanged.items.map((item) => <li key={item.kind}>{explainChange(item)}</li>)
          ) : (
            <li>{NO_CHANGES}</li>
          )}
        </ul>
      </details>

      <p className="text-xs text-muted-foreground">
        As at {formatDate(asAt)} · {DISCUSS_WITH_ADVISER}
      </p>

      <div className="mt-auto flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={selected ? "default" : "secondary"}
          aria-pressed={selected}
          onClick={onSelect}
        >
          Show projection
        </Button>
        {goal.pendingChange ? (
          <Button
            size="sm"
            variant="ghost"
            disabled={withdraw.isPending}
            onClick={() =>
              goal.pendingChange &&
              withdraw.mutate(goal.pendingChange.id, {
                onError: () => toast.error("We couldn't withdraw that change. Please try again."),
              })
            }
          >
            Withdraw change
          </Button>
        ) : (
          <>
            <Button asChild size="sm" variant="secondary">
              <Link to={`/goals/${goal.id}/edit`}>{goal.needsReview ? "Review goal" : "Edit goal"}</Link>
            </Button>
            {goal.needsReview && (
              <Button size="sm" variant="ghost" disabled={submit.isPending} onClick={reconfirm}>
                It&apos;s still correct
              </Button>
            )}
          </>
        )}
      </div>
    </li>
  );
}

function PendingGoalCard({ request }: { request: ChangeRequest }) {
  const withdraw = useWithdrawGoalChange();
  const headingId = `pending-${request.id}`;
  return (
    <li
      aria-labelledby={headingId}
      className="flex flex-col gap-3 rounded-xl border border-dashed border-line2 bg-sunk p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 id={headingId} className="text-sm font-semibold">
          {request.proposed.name}
        </h3>
        <Badge variant="ai">
          <Clock aria-hidden /> {PENDING_CONFIRMATION}
        </Badge>
      </div>
      <dl className="grid grid-cols-2 gap-2 text-xs">
        <div className="flex flex-col">
          <dt className="text-muted-foreground">Target</dt>
          <dd className="font-mono text-sm font-bold">{formatINR(request.proposed.targetAmount)}</dd>
        </div>
        <div className="flex flex-col">
          <dt className="text-muted-foreground">By</dt>
          <dd className="font-mono text-sm font-bold">{formatDate(request.proposed.targetDate)}</dd>
        </div>
      </dl>
      <p className="text-xs text-muted-foreground">
        Progress is shown once your adviser confirms this goal and the holdings set aside for it.
      </p>
      <Button
        size="sm"
        variant="ghost"
        className="mt-auto w-fit"
        disabled={withdraw.isPending}
        onClick={() =>
          withdraw.mutate(request.id, {
            onError: () => toast.error("We couldn't withdraw that goal. Please try again."),
          })
        }
      >
        Withdraw
      </Button>
    </li>
  );
}
