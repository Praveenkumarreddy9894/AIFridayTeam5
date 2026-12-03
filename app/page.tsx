import Link from "next/link";
import { ArrowRight, Bot, FileSearch, ShieldCheck, Sparkles, UserCheck, Workflow } from "lucide-react";
import { BentoGrid, Tile } from "@/components/app/bento";
import { SiteFooter } from "@/components/app/site-footer";
import { SiteHeader } from "@/components/app/site-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatINR } from "@/lib/utils";

const steps = [
  { icon: FileSearch, title: "Read the record", body: "Copilot gets the selected customer or case as context — nothing more." },
  { icon: Workflow, title: "Reason in steps", body: "Every answer shows the steps it took and the sources it used." },
  { icon: UserCheck, title: "Human decides", body: "Approve or escalate. Nothing ships without a person signing off." },
];

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 space-y-16 px-4 pt-10 md:px-8 md:pt-16">
        {/* Hero */}
        <section className="glass flex flex-col items-start gap-6 rounded-2xl p-6 md:p-12" aria-labelledby="hero-title">
          <Badge variant="ai"><Sparkles /> AI-powered banking</Badge>
          <h1 id="hero-title" className="max-w-3xl text-[40px] font-bold leading-[1.06] tracking-[-1.5px] md:text-[60px]">
            Banking that <span className="text-acc-ink">explains</span> itself.
          </h1>
          <p className="max-w-xl text-lg text-muted-foreground">
            A Claude-powered Copilot for BFSI teams. Every decision comes with its reasons, its sources, and a human who approves it.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/home">Open the dashboard <ArrowRight /></Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link href="/login">Sign in</Link>
            </Button>
          </div>
        </section>

        {/* Features — rows fill 4 columns, one hero tile */}
        <section id="features" className="scroll-mt-32 space-y-5" aria-labelledby="features-title">
          <div>
            <p className="mono-label">Features</p>
            <h2 id="features-title" className="text-2xl font-bold tracking-[-0.5px] md:text-3xl">Everything a reviewer needs on one screen</h2>
          </div>
          <BentoGrid>
            <Tile span="2x1" hero tag="Copilot" title="Answers you can audit">
              <p className="text-sm text-white/85">Steps, sources and an Approve / Escalate decision on every response.</p>
              <Bot className="mt-auto size-8 text-white/90" aria-hidden />
            </Tile>
            <Tile tag="Sources" title="Cited, not guessed">
              <p className="text-sm text-muted-foreground">Each claim links back to the record or policy it came from.</p>
            </Tile>
            <Tile tag="Security" title="Keys stay server-side">
              <p className="text-sm text-muted-foreground">Model calls go through a server route — never the browser.</p>
              <ShieldCheck className="mt-auto size-6 text-acc-ink" aria-hidden />
            </Tile>
            <Tile span="4x1" tag="Sample" title="Indian formatting built in">
              <p className="text-sm text-muted-foreground">
                Amounts read the way your team reads them — e.g. <span className="font-mono text-foreground">{formatINR(1250000)}</span>. Figures on this page are sample data.
              </p>
            </Tile>
          </BentoGrid>
        </section>

        {/* How it works */}
        <section id="how" className="scroll-mt-32 space-y-5" aria-labelledby="how-title">
          <div>
            <p className="mono-label">How it works</p>
            <h2 id="how-title" className="text-2xl font-bold tracking-[-0.5px] md:text-3xl">Three steps, one human in charge</h2>
          </div>
          <ol className="grid gap-3.5 md:grid-cols-3">
            {steps.map(({ icon: Icon, title, body }, i) => (
              <li key={title} className="glass flex flex-col gap-3 rounded-2xl p-5">
                <div className="flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-[10px] bg-acc-soft text-acc-ink"><Icon className="size-4" aria-hidden /></span>
                  <span className="mono-label">Step {i + 1}</span>
                </div>
                <h3 className="font-semibold">{title}</h3>
                <p className="text-sm text-muted-foreground">{body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* CTA */}
        <section id="trust" className="glass scroll-mt-32 flex flex-col items-start justify-between gap-5 rounded-2xl p-6 md:flex-row md:items-center md:p-8" aria-labelledby="cta-title">
          <div>
            <h2 id="cta-title" className="text-xl font-bold md:text-2xl">Built for trust from day one.</h2>
            <p className="text-sm text-muted-foreground">No black boxes. Every AI action is reviewable and reversible.</p>
          </div>
          <Button asChild size="lg">
            <Link href="/home">Get started <ArrowRight /></Link>
          </Button>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
