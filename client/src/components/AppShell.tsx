import type { ReactNode } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { LogOut, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { ROLE_LABELS } from "@app/shared";
import { useCurrentUser, useLogout } from "@/auth/useAuth";
import { BrandMark, BANK_NAME } from "@/components/BrandMark";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/", label: "Overview", end: true },
  { to: "/chat", label: "FD Copilot", end: false },
] as const;

/** Signed-in pages: logo, section nav, user + role, sign out, theme toggle. */
type AppShellProps = {
  children: ReactNode;
  /** Narrow column for reading/chat pages. */
  wide?: boolean;
  /** Fill exactly the viewport (the page scrolls inside itself, e.g. a chat thread). */
  fullHeight?: boolean;
  skipTo?: string;
  skipLabel?: string;
};

export function AppShell({
  children,
  wide = true,
  fullHeight = false,
  skipTo = "main",
  skipLabel = "Skip to content",
}: AppShellProps) {
  const { data: user } = useCurrentUser();
  const logout = useLogout();
  const navigate = useNavigate();

  const signOut = () =>
    logout.mutate(undefined, {
      onSettled: (_data, error) => {
        if (error) toast.error("Signed out on this device", { description: "The server didn't confirm it." });
        navigate("/login", { replace: true });
      },
    });

  return (
    <div
      className={cn(
        "mx-auto flex w-full flex-col gap-5 p-4 md:p-7",
        wide ? "max-w-[1400px]" : "max-w-4xl",
        fullHeight ? "h-dvh" : "min-h-screen",
      )}
    >
      <a
        href={`#${skipTo}`}
        className="sr-only rounded-md bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50"
      >
        {skipLabel}
      </a>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4">
          <Link to="/" aria-label={`${BANK_NAME} home`} className="rounded-md">
            <BrandMark />
          </Link>
          <nav aria-label="Main">
            <ul className="flex gap-1 rounded-lg border border-line bg-sunk p-1">
              {NAV.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      cn(
                        "flex min-h-9 items-center gap-1.5 rounded-sm px-3 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground",
                        isActive && "bg-raise text-foreground shadow-[0_0_0_1px_var(--line2)]",
                      )
                    }
                  >
                    {item.to === "/chat" && <Sparkles className="size-3.5 text-acc-ink" aria-hidden />}
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="flex items-center gap-2">
          {user && (
            <span className="hidden items-center gap-2 text-sm sm:flex">
              <span className="font-medium">{user.name}</span>
              <Badge variant={user.role === "banker" ? "ai" : "secondary"}>{ROLE_LABELS[user.role]}</Badge>
            </span>
          )}
          <Button variant="ghost" size="sm" onClick={signOut} disabled={logout.isPending}>
            <LogOut aria-hidden /> Sign out
          </Button>
          <ThemeToggle />
        </div>
      </header>
      {children}
    </div>
  );
}
