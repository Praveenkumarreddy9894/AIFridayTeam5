# AI Friday · Team 5 — secure BFSI app shell

Vite + React 18 + TypeScript client · Express + SQLite API · Glass Bento theme (`docs/THEME_SPEC.md`).

> Work in progress — the full README (env vars, demo users, security notes) lands in step 8.

## Run it

```bash
npm install
cp server/.env.example server/.env   # then fill in the two JWT secrets (see comments in the file)
npm run dev                          # client http://localhost:5173  ·  API http://localhost:4000
```

## Layout

```
client/   Vite + React app (proxies /api → :4000)
server/   Express API; src/config.ts validates env and fails fast
shared/   Zod schemas + policy constants shared by client and server
docs/     THEME_SPEC.md
```

## Scripts (root)

| Script                               | What it does                                      |
| ------------------------------------ | ------------------------------------------------- |
| `npm run dev`                        | API + client together                             |
| `npm test`                           | server + client tests                             |
| `npm run lint` / `npm run typecheck` | ESLint (zero warnings) / `tsc` in every workspace |
| `npm run build`                      | production builds                                 |
