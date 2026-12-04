import { Link } from "react-router-dom";
import { ArrowRight, CalendarClock, PiggyBank, Plus, RefreshCcw, Repeat, Sparkles } from "lucide-react";
import { toast } from "sonner";
import {
  MATURITY_INSTRUCTION_LABELS,
  type AuthUser,
  type MaturityInstruction,
  type Portfolio,
} from "@app/shared";
import { useCurrentUser } from "@/auth/useAuth";
import { AppShell } from "@/components/AppShell";
import { BentoGrid } from "@/components/BentoGrid";
import { Tile } from "@/components/Tile";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatINR } from "@/lib/utils";
import { AdviserQueue } from "@/goals/AdviserQueue";
import { useGoals } from "@/goals/goalsApi";
import { GoalsSection } from "@/goals/GoalsSection";
import { MeetingPrepTile } from "@/goals/MeetingPrepTile";
import { PortfolioOverview } from "@/portfolio/PortfolioOverview";
import { usePortfolio } from "@/portfolio/portfolioApi";
import { currentValues, formatDate, interestEarnedFy, nextMaturity } from "@/portfolio/portfolioModel";

/**
 * Customer figures come from GET /api/portfolio and GET /api/goals (SQLite). The banker sees the
 * adviser queue from GET /api/adviser/queue; the FD maturity queue is still sample data.
 */

function greeting(now = new Date()): string {
  const h = now.getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

const instructionBadge = (i: MaturityInstruction) => (
  <Badge variant={i === "not_given" ? "warning" : i === "auto_renew" ? "success" : "secondary"}>
    {MATURITY_INSTRUCTION_LABELS[i]}
  </Badge>
);

const demoAction = (what: string) => () => toast.info(`${what} isn't available in this demo yet.`);

export function HomePage() {
  const { data: user } = useCurrentUser();
  if (!user) return null; // RequireAuth guarantees a user; this only narrows the type.
  return (
    <AppShell>
      <main id="main" tabIndex={-1} className="flex flex-col gap-5">
        <div>
          <p className="mono-label">
            Home / {user.role === "banker" ? "Branch servicing" : "My investments"}
          </p>
          <h1 className="text-[30px] font-bold leading-[1.15] tracking-[-0.6px]">
            {greeting()}, {user.name}
          </h1>
        </div>
        {user.role === "banker" ? <BankerHome /> : <CustomerHome />}
      </main>
    </AppShell>
  );
}

function CopilotTile({
  prompts,
  user,
  span = "2x1",
}: {
  prompts: string[];
  user: AuthUser["role"];
  span?: "2x1" | "4x1";
}) {
  return (
    <Tile
      span={span}
      tag="✦ AI Copilot"
      title={user === "banker" ? "Ask about FD servicing rules" : "Questions about your FDs?"}
    >
      <p className="text-sm text-muted-foreground">
        Answers come from the bank&apos;s FD knowledge base, with sources you can check.
      </p>
      <ul className="flex flex-wrap gap-2" aria-label="Example questions">
        {prompts.map((p) => (
          <li key={p} className="rounded-full border border-line2 bg-raise px-3 py-1.5 text-xs text-ink2">
            {p}
          </li>
        ))}
      </ul>
      <Button asChild className="mt-auto w-fit">
        <Link to="/chat">
          <Sparkles aria-hidden /> Open Agent <ArrowRight aria-hidden />
        </Link>
      </Button>
    </Tile>
  );
}

function CustomerHome() {
  const portfolio = usePortfolio();
  return (
    <BentoGrid>
      {portfolio.isPending ? (
        <PortfolioLoading />
      ) : portfolio.isError ? (
        <Tile span="4x1" tag="Your accounts" title="Your portfolio">
          <Alert variant="destructive" title="We couldn't load your portfolio.">
            Please try again in a moment.
          </Alert>
          <Button variant="secondary" className="w-fit" onClick={() => void portfolio.refetch()}>
            <RefreshCcw aria-hidden /> Try again
          </Button>
        </Tile>
      ) : (
        <CustomerPortfolio portfolio={portfolio.data} />
      )}

      {portfolio.isSuccess && <CustomerGoals portfolio={portfolio.data} />}
      <CopilotTile
        user="customer"
        span={portfolio.isSuccess ? "2x1" : "4x1"}
        prompts={[
          "What happens if I give no maturity instruction?",
          "What is the premature withdrawal penalty?",
        ]}
      />
      {portfolio.isSuccess && <FixedDepositsTile portfolio={portfolio.data} />}
    </BentoGrid>
  );
}

/** Goals (01–06) and the next adviser meeting (07). Ends on a 2x1 tile that pairs with the Copilot. */
function CustomerGoals({ portfolio }: { portfolio: Portfolio }) {
  const goals = useGoals();
  if (goals.isPending) {
    return (
      <Tile span="2x1" tag="Your goals">
        <p role="status" className="sr-only">
          Loading your goals…
        </p>
        <Skeleton className="h-24 w-full rounded-xl" />
      </Tile>
    );
  }
  if (goals.isError) {
    return (
      <Tile span="2x1" tag="Your goals" title="Your goals">
        <Alert variant="destructive" title="We couldn't load your goals.">
          Please try again in a moment.
        </Alert>
        <Button variant="secondary" className="w-fit" onClick={() => void goals.refetch()}>
          <RefreshCcw aria-hidden /> Try again
        </Button>
      </Tile>
    );
  }
  return (
    <>
      <GoalsSection overview={goals.data} portfolio={portfolio} />
      <MeetingPrepTile meeting={goals.data.meeting} />
    </>
  );
}

function PortfolioLoading() {
  return (
    <>
      <Tile span="2x1" hero tag="Total portfolio value">
        <p role="status" className="sr-only">
          Loading your portfolio…
        </p>
        <Skeleton className="h-10 w-48 bg-primary-foreground/20" />
      </Tile>
      <Tile tag="Next maturity">
        <Skeleton className="h-8 w-32" />
      </Tile>
      <Tile tag="Interest earned">
        <Skeleton className="h-8 w-28" />
      </Tile>
      <Tile span="4x1" tag="Your accounts" title="Your portfolio">
        <Skeleton className="h-3 w-full rounded-full" />
        <div className="grid gap-3 md:grid-cols-3">
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
        </div>
      </Tile>
    </>
  );
}

function CustomerPortfolio({ portfolio }: { portfolio: Portfolio }) {
  const values = currentValues(portfolio);
  const total = values.fd + values.mf + values.rd;
  const next = nextMaturity(portfolio);
  return (
    <>
      <Tile span="2x1" hero tag="Total portfolio value">
        <p className="font-mono text-[40px] font-bold leading-none tracking-[-1px]">{formatINR(total)}</p>
        <p className="text-sm text-primary-foreground">
          Across {portfolio.fixedDeposits.length} fixed{" "}
          {portfolio.fixedDeposits.length === 1 ? "deposit" : "deposits"}, {portfolio.mutualFunds.length}{" "}
          mutual {portfolio.mutualFunds.length === 1 ? "fund" : "funds"} and{" "}
          {portfolio.recurringDeposits.length} recurring{" "}
          {portfolio.recurringDeposits.length === 1 ? "deposit" : "deposits"}
        </p>
      </Tile>
      <Tile tag="Next maturity" title={next?.maskedNumber ?? "No upcoming maturity"}>
        {next ? (
          <>
            <p className="flex items-center gap-2 font-mono text-2xl font-bold">
              <CalendarClock className="size-5 text-acc-ink" aria-hidden /> {formatDate(next.maturityDate)}
            </p>
            {next.instruction === "not_given" ? (
              <Badge variant="warning" className="w-fit">
                Instruction needed
              </Badge>
            ) : (
              instructionBadge(next.instruction)
            )}
          </>
        ) : (
          <p className="text-sm text-muted-foreground">None of your FDs matures in the future.</p>
        )}
      </Tile>
      <Tile tag="Interest earned" title="This financial year">
        <p className="flex items-center gap-2 font-mono text-2xl font-bold">
          <PiggyBank className="size-5 text-acc-ink" aria-hidden /> {formatINR(interestEarnedFy(portfolio))}
        </p>
        <p className="text-xs text-muted-foreground">On fixed deposits, before TDS</p>
      </Tile>

      <PortfolioOverview portfolio={portfolio} />
    </>
  );
}

function FixedDepositsTile({ portfolio }: { portfolio: Portfolio }) {
  return (
    <>
      <Tile span="4x1" tag="Your accounts" title="Your fixed deposits">
        {portfolio.fixedDeposits.length === 0 ? (
          <p className="text-sm text-muted-foreground">You have no fixed deposits yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Deposit</TableHead>
                <TableHead className="text-right">Principal</TableHead>
                <TableHead>Rate p.a.</TableHead>
                <TableHead>Matures</TableHead>
                <TableHead>On maturity</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {portfolio.fixedDeposits.map((fd) => (
                <TableRow key={fd.id}>
                  <TableCell className="font-mono">{fd.maskedNumber}</TableCell>
                  <TableCell className="text-right font-mono">{formatINR(fd.principal)}</TableCell>
                  <TableCell className="font-mono">{fd.ratePct.toFixed(2)}%</TableCell>
                  <TableCell className="font-mono">{formatDate(fd.maturityDate)}</TableCell>
                  <TableCell>{instructionBadge(fd.instruction)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        <div className="flex flex-wrap gap-2">
          <Button onClick={demoAction("Opening a new FD")}>
            <Plus aria-hidden /> Open a new FD
          </Button>
          <Button variant="secondary" onClick={demoAction("Increasing your RD instalment")}>
            <Repeat aria-hidden /> Top up RD
          </Button>
          <Button variant="secondary" onClick={demoAction("Changing a maturity instruction")}>
            <RefreshCcw aria-hidden /> Change maturity instruction
          </Button>
        </div>
      </Tile>
    </>
  );
}

const MATURITY_QUEUE: {
  customer: string;
  fd: string;
  amount: number;
  maturity: string;
  instruction: MaturityInstruction;
  suggestion: string;
}[] = [
  {
    customer: "[Customer A]",
    fd: "FD ••••4410",
    amount: 750000,
    maturity: "[DATE]",
    instruction: "not_given",
    suggestion: "Remind customer; auto-renews for same tenure if no reply",
  },
  {
    customer: "[Customer B]",
    fd: "FD ••••5182",
    amount: 300000,
    maturity: "[DATE]",
    instruction: "pay_out",
    suggestion: "Credit linked savings account on maturity date",
  },
  {
    customer: "[Customer C]",
    fd: "FD ••••6029",
    amount: 1200000,
    maturity: "[DATE]",
    instruction: "auto_renew",
    suggestion: "Renew at the card rate on the maturity date",
  },
];

function BankerHome() {
  return (
    <BentoGrid>
      <AdviserQueue />

      <Tile span="4x1" tag="Sample data" title="Maturity queue">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Customer</TableHead>
              <TableHead>Deposit</TableHead>
              <TableHead className="text-right">Principal</TableHead>
              <TableHead>Matures</TableHead>
              <TableHead>Instruction</TableHead>
              <TableHead>
                <span className="text-acc-ink">✦</span> Suggested next step
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {MATURITY_QUEUE.map((row) => (
              <TableRow key={row.fd}>
                <TableCell>{row.customer}</TableCell>
                <TableCell className="font-mono">{row.fd}</TableCell>
                <TableCell className="text-right font-mono">{formatINR(row.amount)}</TableCell>
                <TableCell className="font-mono">{row.maturity}</TableCell>
                <TableCell>{instructionBadge(row.instruction)}</TableCell>
                <TableCell className="text-ink2">{row.suggestion}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Tile>

      <CopilotTile
        user="banker"
        prompts={[
          "What documents are needed to close an FD for a deceased depositor?",
          "Show the 1-year FD rate history",
        ]}
      />
      <Tile span="2x1" tag="Quick actions" title="Branch tasks">
        <div className="mt-auto flex flex-wrap gap-2">
          <Button onClick={demoAction("Sending maturity reminders")}>
            <CalendarClock aria-hidden /> Send maturity reminders
          </Button>
          <Button variant="secondary" onClick={demoAction("The escalation queue")}>
            Review escalations
          </Button>
        </div>
      </Tile>
    </BentoGrid>
  );
}
