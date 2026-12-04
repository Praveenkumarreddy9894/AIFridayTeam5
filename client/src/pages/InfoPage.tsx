import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";
import { INFO_PAGES, type InfoContent, type InfoPageKey } from "@/pages/infoContent";

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export function InfoPage({ page }: { page: InfoPageKey }) {
  const content: InfoContent = INFO_PAGES[page];
  const { hash } = useLocation();

  // Client-side navigation doesn't scroll to #anchors by itself (e.g. /help#staff-access).
  useEffect(() => {
    if (hash) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView();
  }, [hash]);

  return (
    <PublicShell skipTo="info-title" skipLabel="Skip to content">
      <main className="flex flex-1 justify-center">
        <article
          aria-labelledby="info-title"
          className="glass flex w-full max-w-3xl flex-col gap-6 rounded-2xl p-6 md:p-9"
        >
          <header className="flex flex-col gap-1">
            <h1
              id="info-title"
              tabIndex={-1}
              className="text-[30px] font-bold leading-tight tracking-[-0.6px]"
            >
              {content.title}
            </h1>
            <p className="text-sm text-muted-foreground">{content.intro}</p>
          </header>
          {content.sections.map((s) => (
            <section
              key={s.heading}
              id={s.id ?? slug(s.heading)}
              aria-labelledby={`${s.id ?? slug(s.heading)}-heading`}
              className="flex scroll-mt-6 flex-col gap-2"
            >
              <h2 id={`${s.id ?? slug(s.heading)}-heading`} className="text-lg font-semibold">
                {s.heading}
              </h2>
              <div className="text-[15px] leading-relaxed text-ink2">{s.body}</div>
            </section>
          ))}
          <Link
            to="/login"
            className="flex items-center gap-1.5 text-sm font-medium text-acc-ink hover:underline"
          >
            <ArrowLeft className="size-4" aria-hidden /> Back to sign in
          </Link>
        </article>
      </main>
    </PublicShell>
  );
}
