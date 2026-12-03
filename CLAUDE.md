# AI Friday · Team 5 — project rules for Claude

BFSI hackathon shell: secure auth + Glass Bento UI, ready for the use case revealed on the day.

## Stack (do not change without asking)

- npm workspaces: `client/` (Vite + React 18 + TS strict), `server/` (Express + TS + SQLite via better-sqlite3), `shared/` (Zod schemas + policy constants used by both).
- Client: React Router v6 (`createBrowserRouter`), TanStack Query, React Hook Form + Zod, Tailwind v4 + shadcn/ui, lucide-react.
- `npm run dev` runs both (concurrently). Vite proxies `/api` → `http://localhost:4000` with the Origin header unchanged.

## UI

- Follow **docs/THEME_SPEC.md** (Glass Bento) exactly. Tokens live in `client/src/styles/globals.css`; never hard-code colours, fonts, radii or spacing outside it.
- Layout: `<BentoGrid>` / `<Tile span="1x1|2x1|2x2|4x1">`. One `hero` tile per grid max; rows fill 4 columns.
- Data: sample/placeholder only (`[VALUE]`), Indian formatting via `formatINR()`.
- Accessibility WCAG 2.2 AA: real buttons/labels, visible focus, `aria-invalid`, skip link, ≥4.5:1 contrast both themes.

## Security (never weaken a control to make something work)

- Tokens only in HttpOnly cookies — never localStorage/sessionStorage (ESLint enforces). No `dangerouslySetInnerHTML` (ESLint enforces); AI markdown goes through DOMPurify.
- Every state-changing request carries the CSRF header (via `client/src/lib/apiClient.ts`).
- Server: Zod-validate body/params/query, parameterised SQL only, deny-by-default role + ownership checks on every route.
- Secrets only in `server/.env` (git-ignored); `server/src/config.ts` fails fast on missing/weak values. The Claude key is server-side only — never `VITE_*`.
- Mask PII before any LLM call; AI only suggests, the server authorises actions. No secrets/PII in logs.

## Conventions

- No `any`, no dead code, no `console.*` (use the server logger).
- Before each step state a short plan; after it, summarise and say how to verify.
