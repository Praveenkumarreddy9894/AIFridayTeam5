import Link from "next/link";
import { Lock, Sparkles } from "lucide-react";
import { ThemeToggle } from "@/components/app/theme-toggle";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Checkbox, Label, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/misc";

export default function LoginPage() {
  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col gap-6 p-4 md:p-8">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="size-3.5 rounded-[3px] bg-primary" aria-hidden />
          <span className="font-semibold">AI Friday · T5</span>
        </div>
        <div className="flex items-center gap-3">
          <Link href="#" className="text-sm text-muted-foreground hover:text-foreground">Help</Link>
          <ThemeToggle />
        </div>
      </header>

      <div className="flex flex-1 flex-wrap items-stretch gap-3.5">
        <section className="glass flex min-w-[300px] flex-[7] flex-col gap-5 rounded-2xl p-6 md:p-9">
          <Badge variant="ai" className="w-fit"><Sparkles /> AI-powered banking</Badge>
          <h1 className="text-[44px] font-bold leading-[1.08] tracking-[-1.5px] md:text-[52px]">
            Banking that <span className="text-acc-ink">explains</span> itself.
          </h1>
          <p className="max-w-md text-muted-foreground">Every AI decision comes with its reasons, its sources, and a human who approves it.</p>
        </section>

        <section className="glass flex min-w-[300px] flex-[5] flex-col gap-5 rounded-2xl p-6 md:p-8">
          <div>
            <h2 className="text-2xl font-bold tracking-[-0.5px]">Welcome back</h2>
            <p className="text-sm text-muted-foreground">Sign in to continue.</p>
          </div>
          <Tabs defaultValue="password">
            <TabsList className="w-full">
              <TabsTrigger value="password" className="flex-1">Password</TabsTrigger>
              <TabsTrigger value="otp" className="flex-1">Mobile OTP</TabsTrigger>
            </TabsList>
            <TabsContent value="password" className="space-y-4">
              <div className="space-y-1.5"><Label htmlFor="cid">Customer ID or email</Label><Input id="cid" placeholder="[Customer ID]" /></div>
              <div className="space-y-1.5">
                <div className="flex justify-between"><Label htmlFor="pw">Password</Label><Link href="#" className="text-xs text-acc-ink">Forgot?</Link></div>
                <Input id="pw" type="password" placeholder="••••••••" />
              </div>
              <div className="flex items-center gap-2.5"><Checkbox id="keep" /><Label htmlFor="keep">Keep me signed in</Label></div>
            </TabsContent>
            <TabsContent value="otp" className="space-y-1.5">
              <Label htmlFor="mob">Mobile number</Label><Input id="mob" inputMode="tel" placeholder="+91 [Mobile]" />
            </TabsContent>
          </Tabs>
          <Button asChild size="lg" className="w-full"><Link href="/home">Sign in →</Link></Button>
          <p className="flex items-center justify-center gap-1.5 text-xs text-ok-ink"><Lock className="size-3.5" /> 256-bit encrypted</p>
        </section>
      </div>
    </div>
  );
}
