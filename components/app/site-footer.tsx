import Link from "next/link";
import { BadgeCheck, Bot, FileSearch, Landmark, ShieldCheck, UserCheck } from "lucide-react";
import { Marquee } from "@/components/app/marquee";

const capabilities = [
  { icon: Bot, label: "Explainable AI" },
  { icon: UserCheck, label: "Human approval" },
  { icon: FileSearch, label: "Cited sources" },
  { icon: ShieldCheck, label: "Server-side model calls" },
  { icon: Landmark, label: "Built for BFSI" },
  { icon: BadgeCheck, label: "Audit-ready trails" },
];

const columns = [
  { title: "Product", links: [{ href: "#features", label: "Features" }, { href: "#how", label: "How it works" }, { href: "/home", label: "Dashboard" }] },
  { title: "Account", links: [{ href: "/login", label: "Sign in" }, { href: "/home", label: "Get started" }] },
  { title: "Company", links: [{ href: "#trust", label: "Trust" }, { href: "#", label: "Contact [VALUE]" }] },
];

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-line">
      {/* Capability marquee */}
      <div className="border-b border-line py-4">
        <Marquee
          label="Capabilities"
          duration={45}
          reverse
          className="mx-auto max-w-6xl px-4 md:px-8"
          itemClassName="glass rounded-full px-4 py-2 text-sm"
          items={capabilities.map(({ icon: Icon, label }) => (
            <>
              <Icon className="size-4 text-acc-ink" aria-hidden />
              <span>{label}</span>
            </>
          ))}
        />
      </div>

      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-4 md:px-8">
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="size-3.5 rounded-[3px] bg-primary" aria-hidden />
            <span className="font-semibold">AI Friday · T5</span>
          </div>
          <p className="text-sm text-muted-foreground">Banking AI that shows its reasons, its sources, and who approved it.</p>
        </div>
        {columns.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <p className="mono-label mb-3">{col.title}</p>
            <ul className="space-y-2 text-sm">
              {col.links.map((l) => (
                <li key={l.label}>
                  <Link href={l.href} className="rounded-sm text-muted-foreground hover:text-foreground">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <div className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between md:px-8">
          <p>© {new Date().getFullYear()} AI Friday · Team 5. Sample data only.</p>
          <p className="font-mono">Glass Bento theme</p>
        </div>
      </div>
    </footer>
  );
}
