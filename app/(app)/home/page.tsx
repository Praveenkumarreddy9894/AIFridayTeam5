import { ArrowDownLeft, ArrowUpRight, Plus, TrendingUp } from "lucide-react";
import { AppShell } from "@/components/app/app-shell";
import { BentoGrid, Tile } from "@/components/app/bento";
import { Copilot } from "@/components/app/copilot";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress, Avatar, AvatarFallback } from "@/components/ui/misc";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatINR } from "@/lib/utils";

// ── SAMPLE DATA — replace with the use-case data on the day ──
const BARS = [42, 55, 48, 62, 58, 70, 66, 74, 69, 80, 77, 88];
const SPEND = [
  { label: "Rent", pct: 38, color: "var(--chart-1)" },
  { label: "Groceries", pct: 22, color: "var(--chart-2)" },
  { label: "Travel", pct: 18, color: "var(--chart-3)" },
  { label: "Other", pct: 22, color: "var(--chart-4)" },
];
const TXNS = [
  { date: "02 Dec", desc: "[Sample] Salary credit", note: "Matches monthly pattern", status: "Cleared", amount: 120000, in: true },
  { date: "01 Dec", desc: "[Sample] UPI · Merchant A", note: "New merchant, high value", status: "Flagged", amount: 48500, in: false },
  { date: "30 Nov", desc: "[Sample] NEFT · Landlord", note: "Recurring rent", status: "Cleared", amount: 35000, in: false },
  { date: "29 Nov", desc: "[Sample] Card · Online", note: "Foreign currency", status: "Review", amount: 12450, in: false },
];
const statusVariant = { Cleared: "success", Flagged: "danger", Review: "warning" } as const;

export default function HomePage() {
  return (
    <AppShell title="Good morning, [Name]" crumb="Overview">
      <BentoGrid>
        {/* 1 · Balance 2×2 */}
        <Tile span="2x2" tag="Total balance · sample">
          <div className="flex flex-wrap items-end gap-3">
            <p className="text-[44px] font-bold leading-none tracking-[-1.5px]">{formatINR(1245000)}</p>
            <Badge variant="success"><TrendingUp /> 4.2%</Badge>
          </div>
          <div className="flex flex-1 items-end gap-1.5 pt-4" role="img" aria-label="Monthly balance, sample data">
            {BARS.map((h, i) => (
              <div
                key={i}
                className={i === BARS.length - 1 ? "flex-1 rounded-[6px_6px_2px_2px] bg-primary" : "flex-1 rounded-[6px_6px_2px_2px] border border-edge bg-raise"}
                style={{ height: `${h * 1.6}px` }}
              />
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button><ArrowUpRight /> Transfer</Button>
            <Button variant="secondary">Pay bills</Button>
            <Button variant="secondary"><Plus /> Add money</Button>
          </div>
        </Tile>

        {/* 2 · KPI */}
        <Tile tag="Spent this month">
          <p className="text-3xl font-bold tracking-[-1px]">{formatINR(64200)}</p>
          <div className="mt-auto space-y-1.5">
            <div className="flex justify-between text-xs text-muted-foreground"><span>Budget</span><span className="font-mono">64%</span></div>
            <Progress value={64} aria-label="Budget used" />
          </div>
        </Tile>

        {/* 3 · Hero (only solid tile) */}
        <Tile hero tag="Pre-approved">
          <p className="text-2xl font-bold leading-tight">Personal loan up to {formatINR(500000)}</p>
          <Button size="sm" className="mt-auto w-fit bg-white/20 text-white shadow-none hover:bg-white/30">View offer</Button>
        </Tile>

        {/* 4 · Credit score */}
        <Tile tag="Credit score">
          <div className="flex items-center gap-4">
            <svg viewBox="0 0 36 36" className="size-20 -rotate-90" aria-hidden>
              <circle cx="18" cy="18" r="15.9" fill="none" stroke="var(--border)" strokeWidth="3" />
              <circle cx="18" cy="18" r="15.9" fill="none" stroke="var(--primary)" strokeWidth="3" strokeDasharray="78 100" strokeLinecap="round" />
            </svg>
            <div>
              <p className="font-mono text-3xl font-bold">[782]</p>
              <Badge variant="success">Good</Badge>
            </div>
          </div>
        </Tile>

        {/* 5 · Alerts */}
        <Tile tag="Alerts">
          <ul className="space-y-2 text-sm">
            <li className="flex items-center justify-between gap-2">Unusual login <Badge variant="danger">High</Badge></li>
            <li className="flex items-center justify-between gap-2">KYC renewal <Badge variant="warning">5 days</Badge></li>
            <li className="flex items-center justify-between gap-2">Card limit <Badge variant="success">Done</Badge></li>
          </ul>
        </Tile>

        {/* 6 · Copilot 2×2 */}
        <Tile span="2x2" tag="AI Copilot" title="Ask about your money" action={<Badge variant="ai">✦ Claude</Badge>}>
          <Copilot />
        </Tile>

        {/* 7 · Where money went 2×1 */}
        <Tile span="2x1" tag="Where your money went · sample">
          <div className="flex h-3 overflow-hidden rounded-full">
            {SPEND.map((s) => <div key={s.label} style={{ width: `${s.pct}%`, background: s.color }} />)}
          </div>
          <ul className="grid grid-cols-2 gap-2 text-[13px]">
            {SPEND.map((s) => (
              <li key={s.label} className="flex items-center gap-2">
                <span className="size-2.5 rounded-sm" style={{ background: s.color }} />
                {s.label}
                <span className="ml-auto font-mono text-muted-foreground">{s.pct}%</span>
              </li>
            ))}
          </ul>
        </Tile>

        {/* 8 · Quick pay 2×1 */}
        <Tile span="2x1" tag="Quick pay">
          <div className="flex flex-wrap items-center gap-3">
            {["AK", "RS", "MP", "DV"].map((i) => (
              <button key={i} type="button" className="flex flex-col items-center gap-1 text-xs text-muted-foreground">
                <Avatar className="size-11"><AvatarFallback>{i}</AvatarFallback></Avatar>[Payee]
              </button>
            ))}
            <Button variant="secondary" size="icon" className="size-11 rounded-full" aria-label="New payee"><Plus /></Button>
          </div>
        </Tile>

        {/* 9 · Transactions 4×1 */}
        <Tile span="4x1" tag="Recent transactions · sample">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Date</TableHead><TableHead>Description</TableHead><TableHead>AI note</TableHead>
                <TableHead>Status</TableHead><TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {TXNS.map((t) => (
                <TableRow key={t.desc}>
                  <TableCell className="font-mono text-muted-foreground">{t.date}</TableCell>
                  <TableCell className="flex items-center gap-2">
                    {t.in ? <ArrowDownLeft className="size-4 text-ok-ink" /> : <ArrowUpRight className="size-4 text-muted-foreground" />}
                    {t.desc}
                  </TableCell>
                  <TableCell className="text-muted-foreground">✦ {t.note}</TableCell>
                  <TableCell><Badge variant={statusVariant[t.status as keyof typeof statusVariant]}>{t.status}</Badge></TableCell>
                  <TableCell className={`text-right font-mono ${t.in ? "text-ok-ink" : ""}`}>{t.in ? "+" : "−"}{formatINR(t.amount)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Tile>
      </BentoGrid>
    </AppShell>
  );
}
