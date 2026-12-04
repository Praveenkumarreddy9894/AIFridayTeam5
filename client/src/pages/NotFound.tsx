import { Link } from "react-router-dom";
import { PublicShell } from "@/components/PublicShell";
import { Button } from "@/components/ui/button";

export function NotFoundPage() {
  return (
    <PublicShell skipTo="notfound-title" skipLabel="Skip to content">
      <main className="flex flex-1 items-start justify-center">
        <section
          aria-labelledby="notfound-title"
          className="glass flex w-full max-w-md flex-col items-start gap-4 rounded-2xl p-6 md:p-8"
        >
          <p className="mono-label">Error 404</p>
          <h1 id="notfound-title" tabIndex={-1} className="text-2xl font-bold tracking-[-0.5px]">
            We couldn&apos;t find that page
          </h1>
          <p className="text-sm text-muted-foreground">The link may be old, or the address mistyped.</p>
          <Button asChild>
            <Link to="/">Go to home</Link>
          </Button>
        </section>
      </main>
    </PublicShell>
  );
}
