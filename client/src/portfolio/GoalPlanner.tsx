import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertTriangle, CheckCircle2, Info, Landmark, Repeat } from "lucide-react";
import { Tile } from "@/components/Tile";
import { Badge } from "@/components/ui/badge";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { planGoal } from "@/lib/goalPlanner";
import { formatINR, formatINRCompact } from "@/lib/utils";
import { ProjectionChart } from "@/portfolio/ProjectionChart";
import { sampleHoldings } from "@/portfolio/samplePortfolio";

const num = (field: string) => z.number({ error: `Enter the ${field} as a number` });

const goalSchema = z.object({
  goal: num("goal amount")
    .min(10_000, "Goal must be at least ₹10,000")
    .max(100_000_000, "Goal can be at most ₹10 crore"),
  years: num("number of years").int("Use whole years").min(1, "At least 1 year").max(30, "At most 30 years"),
  mfReturn: num("expected return").min(0, "Can't be negative").max(20, "At most 20% a year"),
});

type GoalInput = z.infer<typeof goalSchema>;

const DEFAULTS: GoalInput = { goal: 1_000_000, years: 5, mfReturn: 12 };

/**
 * Compares the customer's current FD + RD + mutual-fund holdings with a savings goal and works out
 * how much more to put into an RD (monthly) or an FD (one-time) to reach it. Runs entirely in the
 * browser on sample data; nothing is sent to the server.
 */
export function GoalPlanner() {
  const {
    register,
    subscribe,
    formState: { errors },
  } = useForm<GoalInput>({ resolver: zodResolver(goalSchema), mode: "onChange", defaultValues: DEFAULTS });

  // The plan follows the last *valid* inputs, so a half-typed number doesn't blank the chart.
  const [applied, setApplied] = useState<GoalInput>(DEFAULTS);
  useEffect(() => {
    return subscribe({
      formState: { values: true },
      callback: ({ values }) => {
        const parsed = goalSchema.safeParse(values);
        if (parsed.success) setApplied(parsed.data);
      },
    });
  }, [subscribe]);

  const plan = useMemo(
    () => planGoal(sampleHoldings(applied.mfReturn), applied.goal, applied.years),
    [applied],
  );
  const progressPct = Math.round(plan.progress * 100);

  return (
    <Tile
      span="4x1"
      tag="Goal planner"
      title="Will your current investments reach your goal?"
      action={
        plan.achievable ? (
          <Badge variant="success">
            <CheckCircle2 aria-hidden /> On track
          </Badge>
        ) : (
          <Badge variant="warning">
            <AlertTriangle aria-hidden /> Shortfall
          </Badge>
        )
      }
    >
      <div className="grid gap-5 wide:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="flex flex-col gap-4">
          <form
            noValidate
            onSubmit={(e) => e.preventDefault()}
            aria-label="Your goal"
            className="grid grid-cols-2 gap-3"
          >
            <Field
              id="goal-amount"
              label="Goal amount (₹)"
              description={formatINR(applied.goal)}
              error={errors.goal?.message}
              className="col-span-2"
            >
              {(a11y) => (
                <Input
                  {...a11y}
                  {...register("goal", { valueAsNumber: true })}
                  type="number"
                  inputMode="numeric"
                  min={10_000}
                  step={10_000}
                  className="font-mono"
                />
              )}
            </Field>
            <Field id="goal-years" label="In (years)" error={errors.years?.message}>
              {(a11y) => (
                <Input
                  {...a11y}
                  {...register("years", { valueAsNumber: true })}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={30}
                  step={1}
                  className="font-mono"
                />
              )}
            </Field>
            <Field id="goal-mf-return" label="MF return (% p.a.)" error={errors.mfReturn?.message}>
              {(a11y) => (
                <Input
                  {...a11y}
                  {...register("mfReturn", { valueAsNumber: true })}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={20}
                  step={0.5}
                  className="font-mono"
                />
              )}
            </Field>
          </form>

          <section aria-labelledby="goal-verdict" className="flex flex-col gap-2" aria-live="polite">
            <h3 id="goal-verdict" className="text-sm font-semibold">
              {plan.achievable
                ? `Yes, you're on track to reach ${formatINRCompact(plan.goal)} in ${plan.years} ${plan.years === 1 ? "year" : "years"}.`
                : `Not yet: you're ${formatINR(plan.shortfall)} short of ${formatINRCompact(plan.goal)} in ${plan.years} ${plan.years === 1 ? "year" : "years"}.`}
            </h3>
            <Progress
              value={progressPct}
              aria-label="Progress toward goal"
              aria-valuetext={`${progressPct}% of goal`}
            />
            <dl className="grid grid-cols-2 gap-2 text-xs">
              <div className="flex flex-col">
                <dt className="text-muted-foreground">Projected value</dt>
                <dd className="font-mono text-base font-bold">{formatINR(plan.projected.total)}</dd>
              </div>
              <div className="flex flex-col">
                <dt className="text-muted-foreground">
                  {plan.achievable ? "Ahead of goal by" : "Gap to goal"}
                </dt>
                <dd
                  className={
                    plan.achievable
                      ? "font-mono text-base font-bold text-ok-ink"
                      : "font-mono text-base font-bold text-warn-ink"
                  }
                >
                  {formatINR(Math.abs(plan.projected.total - plan.goal))}
                </dd>
              </div>
            </dl>
          </section>

          {!plan.achievable && (
            <section aria-labelledby="goal-options" className="flex flex-col gap-2">
              <h3 id="goal-options" className="text-sm font-semibold">
                Either of these closes the gap:
              </h3>
              <ul className="flex flex-col gap-2">
                <Option
                  icon={Repeat}
                  title={`Add ${formatINR(plan.extraMonthlyRd)} a month to your RD`}
                  body={`Paid every month for ${plan.years * 12} months at your RD rate.`}
                />
                <Option
                  icon={Landmark}
                  title={`Put ${formatINR(plan.extraLumpSumFd)} in a new FD today`}
                  body="One-time deposit at your average FD rate, renewed until the goal date."
                />
              </ul>
            </section>
          )}
        </div>

        <ProjectionChart plan={plan} />
      </div>

      <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
        <Info className="mt-px size-3.5 shrink-0" aria-hidden />
        Sample figures. Assumes FDs and the RD renew at today&apos;s rates, the SIP continues and mutual funds
        grow at the return you enter. Pre-tax and not financial advice; market-linked returns can go down as
        well as up.
      </p>
    </Tile>
  );
}

function Option({ icon: Icon, title, body }: { icon: typeof Repeat; title: string; body: string }) {
  return (
    <li className="flex gap-3 rounded-xl border border-line2 bg-sunk p-3">
      <span
        aria-hidden
        className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-acc-soft text-acc-ink"
      >
        <Icon className="size-4" />
      </span>
      <span className="flex flex-col gap-0.5">
        <span className="text-sm font-semibold">{title}</span>
        <span className="text-xs text-muted-foreground">{body}</span>
      </span>
    </li>
  );
}
