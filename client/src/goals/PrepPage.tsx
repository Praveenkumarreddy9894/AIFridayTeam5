import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Plus, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PREP_MAX_QUESTIONS, PREP_QUESTION_MAX_LENGTH, type GoalsOverview, type Meeting } from "@app/shared";
import { useCurrentUser } from "@/auth/useAuth";
import { AppShell } from "@/components/AppShell";
import { BentoGrid } from "@/components/BentoGrid";
import { Tile } from "@/components/Tile";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { ApiError } from "@/lib/apiClient";
import { cn, formatINR } from "@/lib/utils";
import { useCompletePrep, useGoals, useStartPrep } from "@/goals/goalsApi";
import {
  ASSUMPTIONS_FOOTNOTE,
  NEEDS_REVIEW,
  NO_CHANGES,
  PREP_STATUS_LABEL,
  STATUS_LABEL,
  explainChange,
} from "@/goals/wording";
import { formatDate } from "@/portfolio/portfolioModel";

/** /prep — component 07: a short, read-mostly prep flow; questions go to the adviser, not to an AI. */
export function PrepPage() {
  const { data: user } = useCurrentUser();
  const goals = useGoals();

  let body: ReactNode;
  if (user?.role !== "customer") {
    body = <Alert title="Meeting prep is for customers.">Advisers see prep status on the home page.</Alert>;
  } else if (goals.isPending) {
    body = <Spinner label="Loading your meeting" />;
  } else if (goals.isError) {
    body = (
      <Alert variant="destructive" title="We couldn't load your meeting.">
        Please try again in a moment.
      </Alert>
    );
  } else if (!goals.data.meeting) {
    body = (
      <Alert title="You have no upcoming adviser meeting.">
        When one is booked, you can prepare for it here.
      </Alert>
    );
  } else {
    body = <PrepFlow overview={goals.data} meeting={goals.data.meeting} />;
  }

  return (
    <AppShell>
      <main id="main" tabIndex={-1} className="flex flex-col gap-5">
        <div>
          <Link to="/" className="mono-label inline-flex items-center gap-1 rounded-sm hover:text-foreground">
            <ArrowLeft className="size-3" aria-hidden /> Home / Meeting prep
          </Link>
          <h1 className="text-[30px] font-bold leading-[1.15] tracking-[-0.6px]">
            Prepare for your adviser meeting
          </h1>
          <p className="text-sm text-muted-foreground">Takes about 5 minutes.</p>
        </div>
        {body}
      </main>
    </AppShell>
  );
}

function PrepFlow({ overview, meeting }: { overview: GoalsOverview; meeting: Meeting }) {
  const navigate = useNavigate();
  const start = useStartPrep();
  const complete = useCompletePrep();
  const [questions, setQuestions] = useState<string[]>(
    meeting.prep.questions.length > 0 ? meeting.prep.questions : [""],
  );

  // Opening the page starts the prep clock once (the "prep effort" measure).
  const started = useRef(false);
  const { mutate: startPrep } = start;
  useEffect(() => {
    if (meeting.prep.status === "not_started" && !started.current) {
      started.current = true;
      startPrep();
    }
  }, [meeting.prep.status, startPrep]);

  const tooLong = questions.some((q) => q.length > PREP_QUESTION_MAX_LENGTH);
  const send = () =>
    complete.mutate(questions.map((q) => q.trim()).filter(Boolean), {
      onSuccess: () => {
        toast.success("Sent to your adviser.", {
          description: "They'll see your questions before the meeting.",
        });
        navigate("/");
      },
    });

  return (
    <BentoGrid>
      <Tile
        span="4x1"
        tag={`Meeting on ${formatDate(meeting.scheduledFor)}`}
        title="Step 1 · Your goals at a glance"
        action={
          <Badge variant={meeting.prep.status === "completed" ? "success" : "secondary"}>
            {PREP_STATUS_LABEL[meeting.prep.status]}
          </Badge>
        }
      >
        {overview.goals.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            You have no confirmed goals yet.{" "}
            <Link to="/goals/new" className="text-acc-ink underline">
              Add a goal
            </Link>{" "}
            to talk through at the meeting.
          </p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2" aria-label="Your goals">
            {overview.goals.map((g) => (
              <li key={g.id} className="flex flex-col gap-2 rounded-xl border border-line2 bg-sunk p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{g.name}</span>
                  <Badge variant={g.projection.status === "on_track" ? "success" : "warning"}>
                    {STATUS_LABEL[g.projection.status]}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  Target {formatINR(g.targetAmount)} by {formatDate(g.targetDate)} · range{" "}
                  {formatINR(g.projection.adverse)} to {formatINR(g.projection.favourable)}
                </p>
                <ul className="list-disc pl-4 text-xs">
                  {g.whatsChanged && g.whatsChanged.items.length > 0 ? (
                    g.whatsChanged.items.map((item) => <li key={item.kind}>{explainChange(item)}</li>)
                  ) : (
                    <li>{NO_CHANGES}</li>
                  )}
                </ul>
                {g.needsReview && !g.pendingChange && (
                  <p className="text-xs text-warn-ink">
                    {NEEDS_REVIEW}{" "}
                    <Link to={`/goals/${g.id}/edit`} className="underline">
                      Review it
                    </Link>
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-muted-foreground">{ASSUMPTIONS_FOOTNOTE}</p>
      </Tile>

      <Tile span="4x1" tag="Step 2" title="Questions for your adviser">
        <p className="text-sm text-muted-foreground">
          Up to {PREP_MAX_QUESTIONS} questions. Your adviser reads them before the meeting. Please don&apos;t
          include account numbers or passwords.
        </p>
        <ol className="flex flex-col gap-3">
          {questions.map((q, i) => (
            <li key={i} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor={`question-${i}`}>Question {i + 1}</Label>
                {questions.length > 1 && (
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Remove question ${i + 1}`}
                    onClick={() => setQuestions((qs) => qs.filter((_, j) => j !== i))}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                )}
              </div>
              <textarea
                id={`question-${i}`}
                value={q}
                rows={2}
                aria-invalid={q.length > PREP_QUESTION_MAX_LENGTH || undefined}
                aria-describedby={`question-${i}-count`}
                onChange={(e) => setQuestions((qs) => qs.map((x, j) => (j === i ? e.target.value : x)))}
                className={cn(inputClasses, "h-auto py-2")}
              />
              <span
                id={`question-${i}-count`}
                className={cn(
                  "text-xs",
                  q.length > PREP_QUESTION_MAX_LENGTH ? "text-crit-ink" : "text-muted-foreground",
                )}
              >
                {q.length}/{PREP_QUESTION_MAX_LENGTH} characters
              </span>
            </li>
          ))}
        </ol>
        {questions.length < PREP_MAX_QUESTIONS && (
          <Button
            variant="secondary"
            size="sm"
            className="w-fit"
            onClick={() => setQuestions((qs) => [...qs, ""])}
          >
            <Plus aria-hidden /> Add a question
          </Button>
        )}
        {complete.error && (
          <Alert variant="destructive" title="We couldn't send your prep.">
            {complete.error instanceof ApiError
              ? (complete.error.serverMessage ?? "Please try again.")
              : "Please try again."}
          </Alert>
        )}
        <Button className="w-fit" disabled={complete.isPending || tooLong} onClick={send}>
          <Send aria-hidden /> {meeting.prep.status === "completed" ? "Update my prep" : "Send to my adviser"}
        </Button>
      </Tile>
    </BentoGrid>
  );
}
