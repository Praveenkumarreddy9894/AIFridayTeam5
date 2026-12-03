import { Link } from "react-router-dom";
import { Check, Sparkles, TriangleAlert } from "lucide-react";
import { BentoGrid } from "@/components/BentoGrid";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Tile } from "@/components/Tile";
import { Alert } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatINR } from "@/lib/utils";

/** TEMPORARY (step 2): visual check of tokens + base components. Replaced by the router in step 4. */
export function ThemePreview() {
  return (
    <div className="mx-auto flex max-w-[1400px] flex-col gap-5 p-5 md:p-9">
      <a
        href="#main"
        className="sr-only rounded-md bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:absolute focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      <header className="flex items-end justify-between gap-3">
        <div>
          <p className="mono-label">Step 2 · theme check</p>
          <h1 className="text-[30px] font-bold leading-[1.15] tracking-[-0.6px]">Glass Bento components</h1>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild>
            <Link to="/chat">
              <Sparkles aria-hidden /> Open FD Copilot
            </Link>
          </Button>
          <ThemeToggle />
        </div>
      </header>

      <main id="main">
        <BentoGrid>
          <Tile span="2x2" tag="Buttons · badges">
            <div className="flex flex-wrap gap-2">
              <Button>Primary</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="destructive">Destructive</Button>
              <Button variant="link">Link</Button>
              <Button disabled>Disabled</Button>
              <Button size="sm">Small</Button>
              <Button size="lg">Large</Button>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge>Default</Badge>
              <Badge variant="secondary">Secondary</Badge>
              <Badge variant="ai">✦ AI</Badge>
              <Badge variant="success">
                <Check aria-hidden /> Cleared
              </Badge>
              <Badge variant="warning">
                <TriangleAlert aria-hidden /> Review
              </Badge>
              <Badge variant="danger">Flagged</Badge>
            </div>
            <Alert title="Information">Every AI answer shows reasons and sources.</Alert>
            <Alert variant="destructive" title="Sign-in failed">
              Check your details and try again.
            </Alert>
            <div className="flex items-center gap-3">
              <Spinner />
              <Avatar>
                <AvatarFallback className="bg-primary text-primary-foreground">T5</AvatarFallback>
              </Avatar>
              <Skeleton className="h-2.5 w-40" />
            </div>
          </Tile>

          <Tile tag="Balance · sample">
            <p className="text-3xl font-bold tracking-[-1px]">{formatINR(1245000)}</p>
            <div className="mt-auto space-y-1.5">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Budget</span>
                <span className="font-mono">64%</span>
              </div>
              <Progress value={64} aria-label="Budget used" />
            </div>
          </Tile>

          <Tile hero tag="Hero tile">
            <p className="text-2xl font-bold leading-tight">One solid primary tile per grid</p>
          </Tile>

          <Tile span="2x1" tag="Form fields">
            <Field id="demo-email" label="Email" required description="We never share it.">
              {(a11y) => <Input {...a11y} type="email" placeholder="[email]" />}
            </Field>
            <Field id="demo-pw" label="Password" error="Use at least 12 characters.">
              {(a11y) => <Input {...a11y} type="password" />}
            </Field>
            <div className="flex items-center gap-2.5">
              <Checkbox id="demo-keep" />
              <Label htmlFor="demo-keep">Keep me signed in</Label>
            </div>
          </Tile>

          <Tile span="4x1" tag="Tabs · table">
            <Tabs defaultValue="all">
              <TabsList aria-label="Filter transactions">
                <TabsTrigger value="all">All</TabsTrigger>
                <TabsTrigger value="in">Money in</TabsTrigger>
              </TabsList>
              <TabsContent value="all">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    <TableRow>
                      <TableCell className="font-mono text-muted-foreground">02 Dec</TableCell>
                      <TableCell>[Sample] Salary credit</TableCell>
                      <TableCell className="text-right font-mono text-ok-ink">+{formatINR(120000)}</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </TabsContent>
              <TabsContent value="in">
                <p className="text-muted-foreground">[Sample] money-in rows</p>
              </TabsContent>
            </Tabs>
          </Tile>
        </BentoGrid>
      </main>
    </div>
  );
}
