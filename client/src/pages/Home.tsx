import { Link } from "react-router-dom";
import { ArrowRight, CalendarClock, PiggyBank, Plus, RefreshCcw, Repeat, Sparkles } from "lucide-react";
import { toast } from "sonner";
import type { AuthUser } from "@app/shared";
import { useCurrentUser } from "@/auth/useAuth";
import { AppShell } from "@/components/AppShell";
import { BentoGrid } from "@/components/BentoGrid";
import { Tile } from "@/components/Tile";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatINR } from "@/lib/utils";
import { GoalPlanner } from "@/portfolio/GoalPlanner";
import { PortfolioOverview } from "@/portfolio/PortfolioOverview";
import { SAMPLE_FDS, currentValues } from "@/portfolio/samplePortfolio";

/** All figures on this page are sample data for the demo. */

function greeting(now = new Date()): string {
  const h = now.getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

type Instruction = "Auto-renew" | "Pay out" | "Not given";

const instructionBadge = (i: Instruction) =>
  i === "Not given" ? (
    <Badge variant="warning">Not given</Badge>
  ) : (
    <Badge variant={i === "Auto-renew" ? "success" : "secondary"}>{i}</Badge>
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

function CopilotTile({ prompts, user }: { prompts: string[]; user: AuthUser["role"] }) {
  return (
    <Tile
      span="2x1"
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
          <Sparkles aria-hidden /> Open FD Copilot <ArrowRight aria-hidden />
        </Link>
      </Button>
    </Tile>
  );
}

function CustomerHome() {
  const values = currentValues();
  const total = values.fd + values.mf + values.rd;
  return (
    <BentoGrid>
      <Tile span="2x1" hero tag="Total portfolio value">
        <p className="font-mono text-[40px] font-bold leading-none tracking-[-1px]">{formatINR(total)}</p>
        <p className="text-sm text-primary-foreground">
          Across fixed deposits, mutual funds and a recurring deposit (sample)
        </p>
      </Tile>
      <Tile tag="Next maturity" title="FD ••••2231">
        <p className="flex items-center gap-2 font-mono text-2xl font-bold">
          <CalendarClock className="size-5 text-acc-ink" aria-hidden /> [DATE]
        </p>
        <Badge variant="warning" className="w-fit">
          Instruction needed
        </Badge>
      </Tile>
      <Tile tag="Interest earned" title="This financial year">
        <p className="flex items-center gap-2 font-mono text-2xl font-bold">
          <PiggyBank className="size-5 text-acc-ink" aria-hidden /> ₹[VALUE]
        </p>
        <p className="text-xs text-muted-foreground">Before TDS (sample)</p>
      </Tile>

      <PortfolioOverview />
      <GoalPlanner />

      <Tile span="4x1" tag="Sample data" title="Your fixed deposits">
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
            {SAMPLE_FDS.map((fd) => (
              <TableRow key={fd.id}>
                <TableCell className="font-mono">{fd.id}</TableCell>
                <TableCell className="text-right font-mono">{formatINR(fd.principal)}</TableCell>
                <TableCell className="font-mono">{fd.ratePct.toFixed(2)}%</TableCell>
                <TableCell className="font-mono">{fd.maturity}</TableCell>
                <TableCell>{instructionBadge(fd.instruction)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Tile>

      <CopilotTile
        user="customer"
        prompts={[
          "What happens if I give no maturity instruction?",
          "What is the premature withdrawal penalty?",
        ]}
      />
      <Tile span="2x1" tag="Quick actions" title="Manage your investments">
        <div className="mt-auto flex flex-wrap gap-2">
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
    </BentoGrid>
  );
}

const MATURITY_QUEUE: {
  customer: string;
  fd: string;
  amount: number;
  maturity: string;
  instruction: Instruction;
  suggestion: string;
}[] = [
  {
    customer: "[Customer A]",
    fd: "FD ••••4410",
    amount: 750000,
    maturity: "[DATE]",
    instruction: "Not given",
    suggestion: "Remind customer; auto-renews for same tenure if no reply",
  },
  {
    customer: "[Customer B]",
    fd: "FD ••••5182",
    amount: 300000,
    maturity: "[DATE]",
    instruction: "Pay out",
    suggestion: "Credit linked savings account on maturity date",
  },
  {
    customer: "[Customer C]",
    fd: "FD ••••6029",
    amount: 1200000,
    maturity: "[DATE]",
    instruction: "Auto-renew",
    suggestion: "Renew at the card rate on the maturity date",
  },
];

function BankerHome() {
  return (
    <BentoGrid>
      <Tile hero tag="Maturing this week">
        <p className="font-mono text-[40px] font-bold leading-none">[VALUE]</p>
        <p className="text-sm text-primary-foreground">Deposits across the branch</p>
      </Tile>
      <Tile tag="Awaiting instruction">
        <p className="font-mono text-3xl font-bold">[VALUE]</p>
        <Badge variant="warning" className="w-fit">
          Follow up
        </Badge>
      </Tile>
      <Tile tag="Escalations open">
        <p className="font-mono text-3xl font-bold">[VALUE]</p>
        <p className="text-xs text-muted-foreground">From Copilot reviews</p>
      </Tile>
      <Tile tag="Copilot answers approved">
        <p className="font-mono text-3xl font-bold">[VALUE]%</p>
        <p className="text-xs text-muted-foreground">Last 30 days</p>
      </Tile>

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
