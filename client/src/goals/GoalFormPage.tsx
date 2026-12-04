import { useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, Send } from "lucide-react";
import { toast } from "sonner";
import {
  goalDateBounds,
  goalValuesSchema,
  projectGoal,
  type Goal,
  type GoalsOverview,
  type Portfolio,
} from "@app/shared";
import { useCurrentUser } from "@/auth/useAuth";
import { AppShell } from "@/components/AppShell";
import { BentoGrid } from "@/components/BentoGrid";
import { Tile } from "@/components/Tile";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { ApiError } from "@/lib/apiClient";
import { formatINR } from "@/lib/utils";
import { useGoals, useSubmitGoalChange } from "@/goals/goalsApi";
import { ScenarioRange } from "@/goals/ScenarioRange";
import { ASSUMPTIONS_FOOTNOTE, STATUS_LABEL } from "@/goals/wording";
import { usePortfolio } from "@/portfolio/portfolioApi";

/** /goals/new and /goals/:id/edit: capture or refresh a goal (03) and earmark holdings to it (02). */
export function GoalFormPage() {
  const { id } = useParams();
  const { data: user } = useCurrentUser();
  const goals = useGoals();
  const portfolio = usePortfolio();
  const editing = id !== undefined;

  let body: ReactNode;
  if (user?.role !== "customer") {
    body = <Alert title="Goals are for customers.">Advisers confirm goal changes from the home page.</Alert>;
  } else if (goals.isPending || portfolio.isPending) {
    body = <Spinner label="Loading your goals" />;
  } else if (goals.isError || portfolio.isError) {
    body = (
      <Alert variant="destructive" title="We couldn't load your goals.">
        Please try again in a moment.
      </Alert>
    );
  } else {
    const goal = editing ? goals.data.goals.find((g) => g.id === id) : undefined;
    if (editing && !goal) {
      body = <Alert title="Goal not found.">It may have been removed. Go back to your goals.</Alert>;
    } else if (goal?.pendingChange) {
      body = (
        <Alert title="This goal already has a change waiting for your adviser.">
          You can make another change once your adviser has looked at it, or withdraw it from your goals.
        </Alert>
      );
    } else {
      body = <GoalForm overview={goals.data} portfolio={portfolio.data} goal={goal} />;
    }
  }

  return (
    <AppShell>
      <main id="main" tabIndex={-1} className="flex flex-col gap-5">
        <div>
          <Link to="/" className="mono-label inline-flex items-center gap-1 rounded-sm hover:text-foreground">
            <ArrowLeft className="size-3" aria-hidden /> Home / Your goals
          </Link>
          <h1 className="text-[30px] font-bold leading-[1.15] tracking-[-0.6px]">
            {editing ? "Review your goal" : "Add a goal"}
          </h1>
        </div>
        {body}
      </main>
    </AppShell>
  );
}

type Holding = { id: string; label: string; detail: string; value: number };

function holdingList(p: Portfolio): Holding[] {
  return [
    ...p.fixedDeposits.map((h) => ({
      id: h.id,
      label: h.maskedNumber,
      detail: `Fixed deposit · ${h.ratePct.toFixed(2)}% p.a.`,
      value: h.principal,
    })),
    ...p.recurringDeposits.map((h) => ({
      id: h.id,
      label: h.maskedNumber,
      detail: `Recurring deposit · ${formatINR(h.monthlyInstalment)}/mo`,
      value: h.monthlyInstalment * h.instalmentsPaid,
    })),
    ...p.mutualFunds.map((h) => ({
      id: h.id,
      label: h.fundName,
      detail: `Mutual fund${h.monthlySip > 0 ? ` · SIP ${formatINR(h.monthlySip)}/mo` : ""}`,
      value: h.currentValue,
    })),
  ];
}

/** Which goal (by name) each holding is already earmarked to, other than the one being edited. */
function takenBy(overview: GoalsOverview, editingId: string | undefined): Map<string, string> {
  const taken = new Map<string, string>();
  for (const g of overview.goals) {
    if (g.id === editingId) continue;
    g.holdingIds.forEach((h) => taken.set(h, g.name));
    g.pendingChange?.proposed.holdingIds.forEach((h) => taken.set(h, g.name));
  }
  overview.pendingNewGoals.forEach((r) =>
    r.proposed.holdingIds.forEach((h) => taken.set(h, r.proposed.name)),
  );
  return taken;
}

const formSchema = (today: string) => {
  const { min, max } = goalDateBounds(today);
  return goalValuesSchema.omit({ holdingIds: true }).extend({
    targetDate: z
      .string()
      .min(1, "Choose a goal date")
      .refine((d) => d >= min && d <= max, "Choose a date between one month and 40 years from today"),
  });
};
type FormValues = z.infer<ReturnType<typeof formSchema>>;

function GoalForm({
  overview,
  portfolio,
  goal,
}: {
  overview: GoalsOverview;
  portfolio: Portfolio;
  goal?: Goal;
}) {
  const navigate = useNavigate();
  const submit = useSubmitGoalChange();
  const [holdingIds, setHoldingIds] = useState<string[]>(goal?.holdingIds ?? []);
  const { min, max } = goalDateBounds(overview.asAt);
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema(overview.asAt)),
    defaultValues: goal
      ? { name: goal.name, targetAmount: goal.targetAmount, targetDate: goal.targetDate }
      : { name: "", targetAmount: 500_000, targetDate: "" },
  });

  const taken = takenBy(overview, goal?.id);
  const holdings = holdingList(portfolio);
  const values = useWatch({ control });
  const preview = formSchema(overview.asAt).safeParse(values);
  const projection = preview.success
    ? projectGoal(portfolio, { ...preview.data, holdingIds }, overview.asAt)
    : undefined;

  const toggle = (holdingId: string, checked: boolean) =>
    setHoldingIds((ids) => (checked ? [...ids, holdingId] : ids.filter((h) => h !== holdingId)));

  const onSubmit = (data: FormValues) => {
    const proposed = { ...data, holdingIds };
    submit.mutate(
      goal ? { kind: "update", goalId: goal.id, goal: proposed } : { kind: "create", goal: proposed },
      {
        onSuccess: () => {
          toast.success("Sent to your adviser to confirm.", {
            description: "Your goal updates once your adviser has confirmed it.",
          });
          navigate("/");
        },
      },
    );
  };

  const serverError =
    submit.error instanceof ApiError ? (submit.error.serverMessage ?? "Please try again.") : undefined;

  return (
    <BentoGrid>
      <Tile span="2x1" tag="Step 1" title="Your goal">
        <form id="goal-form" noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <Field id="goal-name" label="What are you saving for?" error={errors.name?.message} required>
            {(a11y) => (
              <Input {...a11y} {...register("name")} placeholder="e.g. Child's education" maxLength={60} />
            )}
          </Field>
          <Field
            id="goal-target"
            label="Target amount (₹)"
            description={
              values.targetAmount !== undefined && Number.isFinite(values.targetAmount)
                ? formatINR(values.targetAmount)
                : undefined
            }
            error={errors.targetAmount?.message}
            required
          >
            {(a11y) => (
              <Input
                {...a11y}
                {...register("targetAmount", { valueAsNumber: true })}
                type="number"
                inputMode="numeric"
                min={10_000}
                step={10_000}
                className="font-mono"
              />
            )}
          </Field>
          <Field id="goal-date" label="Goal date" error={errors.targetDate?.message} required>
            {(a11y) => (
              <Input
                {...a11y}
                {...register("targetDate")}
                type="date"
                min={min}
                max={max}
                className="font-mono"
              />
            )}
          </Field>
        </form>
      </Tile>

      <Tile span="2x1" tag="Step 2" title="Set aside holdings for this goal">
        <fieldset className="flex flex-col gap-2">
          <legend className="sr-only">Holdings for this goal</legend>
          {holdings.length === 0 && (
            <p className="text-sm text-muted-foreground">You have no holdings yet.</p>
          )}
          {holdings.map((h) => {
            const other = taken.get(h.id);
            return (
              <label
                key={h.id}
                htmlFor={`holding-${h.id}`}
                className="flex cursor-pointer items-center gap-3 rounded-lg border border-line2 bg-sunk px-3 py-2 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60"
              >
                <Checkbox
                  id={`holding-${h.id}`}
                  checked={holdingIds.includes(h.id)}
                  disabled={other !== undefined}
                  onChange={(e) => toggle(h.id, e.target.checked)}
                />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-medium">{h.label}</span>
                  <span className="text-xs text-muted-foreground">
                    {other ? `Set aside for ${other}` : h.detail}
                  </span>
                </span>
                <span className="font-mono text-sm">{formatINR(h.value)}</span>
              </label>
            );
          })}
        </fieldset>
      </Tile>

      <Tile span="4x1" tag="Step 3" title="Check and send to your adviser">
        {projection && preview.success ? (
          <>
            <p className="text-sm">
              With these holdings: <strong>{STATUS_LABEL[projection.status]}</strong>
            </p>
            <ScenarioRange
              adverse={projection.adverse}
              central={projection.central}
              favourable={projection.favourable}
              target={preview.data.targetAmount}
            />
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Fill in your goal to see the scenario range.</p>
        )}
        <p className="text-xs text-muted-foreground">
          Your adviser confirms every goal before it is added to your records. {ASSUMPTIONS_FOOTNOTE}
        </p>
        {serverError && (
          <Alert variant="destructive" title="We couldn't send your goal.">
            {serverError}
          </Alert>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" form="goal-form" disabled={submit.isPending}>
            <Send aria-hidden /> Send to adviser
          </Button>
          <Button asChild variant="secondary">
            <Link to="/">Cancel</Link>
          </Button>
        </div>
      </Tile>
    </BentoGrid>
  );
}
