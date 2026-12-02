# AI Friday · Team 5 — project rules for Claude

- UI must follow **docs/THEME_SPEC.md** (copy it in from the AI-FRIDAY-TCS Claude Project) ("Glass Bento") exactly: tokens in `app/globals.css`, never hard-code colours/fonts/radii.
- Stack: Next.js App Router + React 19 + TypeScript + Tailwind v4 + shadcn/ui-style components (`components/ui`) + lucide-react.
- Layout: wrap screens in `<AppShell>` and put content in `<BentoGrid>` / `<Tile span="1x1|2x1|2x2|4x1">`. One `hero` tile per grid max; rows must fill 4 columns.
- AI output: use `<Copilot>` (`components/app/copilot.tsx`) — every answer shows steps, sources and Approve / Escalate. LLM calls go through `app/api/copilot/route.ts` (server-side only; key in `.env.local`).
- Data: sample/placeholder only (`[VALUE]`), Indian formatting via `formatINR()`.
- Accessibility: real buttons/labels, visible focus, ≥4.5:1 contrast, `aria-*` per spec §9.
