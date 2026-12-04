import type { ReactNode } from "react";
import { Navigate, Outlet, useLocation, useSearchParams } from "react-router-dom";
import { useCurrentUser } from "@/auth/useAuth";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { CopilotLauncher } from "@/copilot/CopilotLauncher";
import { CopilotProvider } from "@/copilot/CopilotProvider";
import { safeRedirect } from "@/lib/safeRedirect";

function FullPageStatus({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}

function SessionError({ onRetry }: { onRetry: () => void }) {
  return (
    <FullPageStatus>
      <p role="alert">We couldn&apos;t check your session. The server may be unavailable.</p>
      <Button variant="secondary" onClick={onRetry}>
        Try again
      </Button>
    </FullPageStatus>
  );
}

/** Layout route: renders child routes only for a signed-in user, otherwise sends them to /login. */
export function RequireAuth() {
  const { data: user, isPending, isError, refetch } = useCurrentUser();
  const location = useLocation();

  if (isPending) {
    return (
      <FullPageStatus>
        <Spinner label="Checking your session" />
      </FullPageStatus>
    );
  }
  if (isError) return <SessionError onRetry={() => void refetch()} />;
  if (!user) {
    const here = `${location.pathname}${location.search}${location.hash}`;
    const redirect = here === "/" ? "" : `?redirect=${encodeURIComponent(here)}`;
    return <Navigate to={`/login${redirect}`} replace />;
  }
  return (
    <CopilotProvider>
      <Outlet />
      <CopilotLauncher />
    </CopilotProvider>
  );
}

/**
 * Wraps the sign-in page: a signed-in user goes straight to the app, to the (validated) page they
 * originally asked for. This also runs the moment a sign-in succeeds, so it must honour ?redirect=.
 */
export function RedirectIfSignedIn({ children }: { children: ReactNode }) {
  const { data: user, isPending } = useCurrentUser();
  const [searchParams] = useSearchParams();
  if (isPending) {
    return (
      <FullPageStatus>
        <Spinner label="Checking your session" />
      </FullPageStatus>
    );
  }
  if (user) return <Navigate to={safeRedirect(searchParams.get("redirect"))} replace />;
  return <>{children}</>;
}
