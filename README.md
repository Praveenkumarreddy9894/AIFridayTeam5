# AI Friday · Team 5 — BFSI AI app

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · shadcn/ui-style components · lucide-react · Claude (Anthropic SDK).
UI follows the **Glass Bento** theme spec (`docs/THEME_SPEC.md`), dark by default with a light toggle.

## Run it

```bash
npm install
cp .env.example .env.local     # add ANTHROPIC_API_KEY for live Copilot answers
npm run dev                    # http://localhost:3000  →  /home, /login
```

No key? The Copilot still works and returns a labelled **sample** answer.

## Structure

```
app/
  globals.css            Glass Bento tokens (dark + light), .glass utilities
  layout.tsx             Poppins + Geist Mono (self-hosted in app/fonts), ThemeProvider, Toaster
  (app)/home/page.tsx    Sample dashboard (bento grid) — copy this for use-case screens
  login/page.tsx         Login screen
  api/copilot/route.ts   Server route → Claude; returns { steps, answer, sources }
components/
  app/bento.tsx          <BentoGrid> + <Tile span="1x1|2x1|2x2|4x1" hero?>
  app/copilot.tsx        <Copilot context={...}> — reasons, sources, Approve / Escalate
  app/app-shell.tsx      Sidebar + header (breadcrumb, search, notifications, theme toggle)
  ui/*                   Button, Card, Badge, Input, Table, Tabs, Checkbox, Progress, Avatar, Label, Separator, Toaster
lib/utils.ts             cn(), formatINR()  (₹1,00,000 style)
CLAUDE.md                Rules Claude Code follows in this repo
```

## On the day (use case given on the spot)

1. Duplicate `app/(app)/home` → `app/(app)/<use-case>/page.tsx`, wrap in `<AppShell>`, lay tiles out in `<BentoGrid>` (rows must fill 4 columns, one `hero` tile max).
2. Pass the selected record to `<Copilot context={JSON.stringify(record)} />`.
3. Tweak the system prompt in `app/api/copilot/route.ts` for the use case.
4. More shadcn components: `npx shadcn@latest add dialog sheet select …` (components.json is set up), then restyle per spec §6.

Model defaults to `claude-sonnet-5-5`; override with `ANTHROPIC_MODEL` in `.env.local`.
