import Link from "next/link";
import { Sparkles } from "lucide-react";
import { Marquee } from "@/components/app/marquee";
import { ThemeToggle } from "@/components/app/theme-toggle";
import { Button } from "@/components/ui/button";

const nav = [
  { href: "#features", label: "Features" },
  { href: "#how", label: "How it works" },
  { href: "#trust", label: "Trust" },
];

const announcements = [
  "New · Copilot now explains every credit decision",
  "Human-in-the-loop approvals on all AI actions",
  "Sources cited on every answer",
  "Dark & light Glass Bento themes",
  "Sample data only · [VALUE]",
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40">
      {/* Announcement marquee */}
      <div className="border-b border-line bg-acc-soft px-4 py-1.5 text-xs text-acc-ink">
        <Marquee
          label="Announcements"
          duration={35}
          items={announcements.map((a) => (
            <>
              <Sparkles className="size-3.5" aria-hidden />
              <span className="font-medium">{a}</span>
            </>
          ))}
        />
      </div>

      {/* Main bar */}
      <div className="glass !rounded-none !border-x-0 !border-t-0">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 md:px-8">
          <Link href="/" className="flex items-center gap-2 rounded-md" aria-label="AI Friday · Team 5 home">
            <span className="size-3.5 rounded-[3px] bg-primary" aria-hidden />
            <span className="font-semibold">AI Friday · T5</span>
          </Link>

          <nav aria-label="Primary" className="hidden md:block">
            <ul className="flex items-center gap-1">
              {nav.map((n) => (
                <li key={n.href}>
                  <Button asChild variant="ghost" size="sm">
                    <a href={n.href}>{n.label}</a>
                  </Button>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button asChild variant="secondary" className="hidden sm:inline-flex">
              <Link href="/login">Sign in</Link>
            </Button>
            <Button asChild>
              <Link href="/home">Get started</Link>
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
}
