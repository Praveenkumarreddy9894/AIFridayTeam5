import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { CircleHelp } from "lucide-react";
import { BrandMark, BANK_NAME } from "@/components/BrandMark";
import { ThemeToggle } from "@/components/ThemeToggle";
import { cn } from "@/lib/utils";

const FOOTER_LINKS = [
  { to: "/help", label: "Help & support" },
  { to: "/security", label: "Security" },
  { to: "/privacy", label: "Privacy" },
  { to: "/terms", label: "Terms" },
] as const;

type PublicShellProps = {
  /** id of the main landmark's first focus target, for the skip link. */
  skipTo: string;
  skipLabel: string;
  /** "mobile": header logo on phones only, because the page shows its own large one from md up (login). */
  brand?: "always" | "mobile";
  children: ReactNode;
};

/** Signed-out pages (login, help, legal): logo, Help link and theme toggle (THEME_SPEC §7.1), footer links. */
export function PublicShell({ skipTo, skipLabel, brand = "always", children }: PublicShellProps) {
  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col gap-6 p-5 md:p-9">
      <a
        href={`#${skipTo}`}
        className="sr-only rounded-md bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50"
      >
        {skipLabel}
      </a>

      <header className="flex items-center justify-between gap-3">
        <Link
          to="/login"
          aria-label={`${BANK_NAME} sign in`}
          className={cn("rounded-md", brand === "mobile" && "md:invisible")}
        >
          <BrandMark />
        </Link>
        <div className="flex items-center gap-2">
          <Link
            to="/help"
            className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium text-ink2 hover:text-foreground"
          >
            <CircleHelp className="size-4" aria-hidden /> Help
          </Link>
          <ThemeToggle />
        </div>
      </header>

      {children}

      <footer className="flex flex-col items-center justify-between gap-3 border-t border-line pt-4 text-xs text-muted-foreground md:flex-row">
        <p>© {BANK_NAME} (fictional demo). Sample content only: no real accounts or data.</p>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1">
            {FOOTER_LINKS.map((l) => (
              <li key={l.to}>
                <Link to={l.to} className="hover:text-foreground hover:underline">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </footer>
    </div>
  );
}
