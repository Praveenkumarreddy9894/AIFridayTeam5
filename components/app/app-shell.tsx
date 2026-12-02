"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, CreditCard, Home, LineChart, LogOut, Search, Send, ShieldAlert, Sparkles, Wallet } from "lucide-react";
import { ThemeToggle } from "@/components/app/theme-toggle";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/misc";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/home", label: "Overview", icon: Home },
  { href: "#", label: "Accounts", icon: Wallet },
  { href: "#", label: "Cards", icon: CreditCard },
  { href: "#", label: "Payments", icon: Send },
  { href: "#", label: "Insights", icon: LineChart, ai: true },
  { href: "#", label: "Alerts", icon: ShieldAlert, count: 3 },
];

export function AppShell({ title, crumb, children }: { title: string; crumb: string; children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="flex min-h-screen flex-col gap-3.5 p-4 md:p-6 lg:flex-row lg:gap-5">
      <aside className="glass flex shrink-0 flex-col gap-4 rounded-2xl p-4 lg:sticky lg:top-6 lg:h-[calc(100vh-3rem)] lg:w-[236px]">
        <div className="flex items-center gap-2 px-1">
          <span className="size-3.5 rounded-[3px] bg-primary" aria-hidden />
          <span className="font-semibold tracking-tight">AI Friday · T5</span>
        </div>
        <p className="mono-label px-2">Menu</p>
        <nav className="flex flex-row flex-wrap gap-1 lg:flex-col" aria-label="Main">
          {NAV.map(({ href, label, icon: Icon, ai, count }) => {
            const active = href === pathname;
            return (
              <Link
                key={label}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-[42px] items-center gap-2.5 rounded-[10px] px-3 text-sm text-muted-foreground transition-colors hover:bg-raise hover:text-foreground",
                  active && "bg-raise font-semibold text-foreground shadow-[inset_3px_0_0_var(--primary)]"
                )}
              >
                <Icon className="size-[18px]" />
                {label}
                {ai && <span className="ml-auto rounded-full bg-acc-soft px-1.5 text-[10px] font-semibold text-acc-ink">AI</span>}
                {count && <span className="ml-auto rounded-full bg-crit-soft px-1.5 text-[11px] font-semibold text-crit-ink">{count}</span>}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto hidden rounded-xl bg-primary p-3.5 text-primary-foreground lg:block">
          <Sparkles className="size-4" />
          <p className="mt-2 text-sm font-semibold">Ask Copilot</p>
          <p className="text-xs text-white/80">Explainable answers with sources.</p>
        </div>
        <div className="hidden items-center gap-2.5 border-t border-line pt-3 lg:flex">
          <Avatar><AvatarFallback className="bg-primary text-primary-foreground">T5</AvatarFallback></Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">[User Name]</p>
            <p className="truncate text-xs text-muted-foreground">Team 5</p>
          </div>
          <Button asChild variant="ghost" size="icon" aria-label="Sign out">
            <Link href="/login"><LogOut /></Link>
          </Button>
        </div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col gap-5">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <nav aria-label="Breadcrumb" className="text-[13px] text-muted-foreground">
              Home / <span aria-current="page" className="font-medium text-foreground">{crumb}</span>
            </nav>
            <h1 className="text-[30px] font-bold leading-tight tracking-[-0.6px]">{title}</h1>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative hidden sm:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <label htmlFor="global-search" className="sr-only">Search or ask AI</label>
              <input
                id="global-search"
                placeholder="Search or ask AI…"
                className="h-10 w-64 rounded-[10px] border border-input bg-sunk pl-9 pr-12 text-sm placeholder:text-muted-foreground focus-visible:border-primary focus-visible:shadow-[0_0_0_3px_var(--acc-soft)] focus-visible:outline-none"
              />
              <kbd className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md border border-border border-b-2 bg-raise px-1.5 font-mono text-[11px] text-muted-foreground">⌘K</kbd>
            </div>
            <Button variant="secondary" size="icon" aria-label="Notifications" className="relative">
              <Bell />
              <span className="absolute right-2 top-2 size-2 rounded-full bg-primary" />
            </Button>
            <ThemeToggle />
          </div>
        </header>
        {children}
      </main>
    </div>
  );
}
