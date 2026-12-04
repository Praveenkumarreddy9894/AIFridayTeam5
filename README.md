# AI Friday · Team 5: FD Copilot (secure BFSI app shell + RAG)

A Vite + React 18 + TypeScript client and an Express API, styled with Glass Bento (`docs/THEME_SPEC.md`).
The **Copilot chat** (`/chat`) is the FD Maturity Assistant: a Retrieval-Augmented Generation (RAG)
assistant that answers bank staff's fixed-deposit questions only from the documents in `server/knowledge/`.
Every answer shows its reasoning steps, cited sources and Approve / Escalate.

> All documents in `server/knowledge/` are **synthetic sample data**. Do not add real customer data.

## Run it

```bash
npm install
cp server/.env.example server/.env   # fill in the two JWT secrets and the two demo passwords (see below)
npm run dev                          # client http://localhost:5173  ·  API http://localhost:4000
```

Open http://localhost:5173. Signed-out visitors always land on the **sign-in page**, which has two tabs:

| Tab      | Demo username | Password (set in `server/.env`) | After sign-in                |
| -------- | ------------- | ------------------------------- | ---------------------------- |
| Customer | `customer`    | `DEMO_CUSTOMER_PASSWORD`        | "My deposits" dashboard      |
| Banker   | `banker`      | `DEMO_BANKER_PASSWORD`          | "Branch servicing" dashboard |

Passwords must be at least 12 characters; an account is only created when its password is set. Signing in on
the wrong tab fails exactly like a wrong password. The FD Copilot (`/chat`) is available to both roles.

Public pages (no sign-in): `/forgot-password`, `/register`, `/help`, `/security`, `/privacy`, `/terms`.
"Lumen Bank" is a fictional demo bank; all figures are placeholders.

On first start the API downloads a ~25 MB embedding model from huggingface.co and indexes the knowledge base
in memory (a few seconds). The chat shows "Indexing knowledge base…" until it is ready.

### LLM options (`server/.env`)

| Setting                        | Result                                                                                       |
| ------------------------------ | -------------------------------------------------------------------------------------------- |
| `LLM_BASE_URL` + `LLM_API_KEY` | Internal GenAI lab gateway (Anthropic-compatible), model `LLM_MODEL`                         |
| `ANTHROPIC_API_KEY`            | Anthropic API directly, model `ANTHROPIC_MODEL`                                              |
| neither                        | **Retrieval only**: the Copilot shows the best-matching passages instead of a written answer |

If the embedding model can't be downloaded (offline / blocked network), the server falls back to keyword (BM25)
search automatically, so the app keeps working. Set `RAG_RETRIEVER=vector` to make that a hard error instead.

## How the RAG flow works

```
INDEXING (at API start, or `npm run ingest` for Pinecone)
  server/knowledge/*.{md,txt,pdf} -> chunks (800 chars, 150 overlap; rate-table PDFs one row per chunk)
    -> embeddings (all-MiniLM-L6-v2, 384-d) -> in-memory store or Pinecone

QUERYING (POST /api/copilot/ask { question })
  1. embed the question (or keyword-score it)
  2. take the RAG_TOP_K closest passages
  3. Claude answers only from those passages with [n] citations
  -> { answer, steps, sources: [{ ref, source, score, excerpt }], mode, retriever }
```

| Endpoint                   | Purpose                                                                 |
| -------------------------- | ----------------------------------------------------------------------- |
| `POST /api/copilot/ask`    | Grounded answer (400 bad input, 503 + `Retry-After` while indexing)     |
| `GET /api/copilot/status`  | `indexing` / `ready` (passages, retriever, LLM) / `error`               |
| `POST /api/copilot/search` | Retrieval only, no LLM: for debugging search. Not exposed in production |

**Adding knowledge:** drop `.md`, `.txt` or `.pdf` files into `server/knowledge/`, then restart the API
(or, with Pinecone, run `npm run ingest -w server`). Scanned PDFs need OCR first. More detail: `docs/FD_RAG.md`.

## Layout

```
client/            Vite + React app (proxies /api -> :4000); Copilot UI in src/pages/Chat.tsx
server/            Express API
  src/rag/         chunking, PDF rate tables, embeddings, vector store, keyword index, LLM, service
  src/routes/      /api/copilot router
  knowledge/       FD knowledge base (synthetic)
shared/            Zod schemas + constants shared by client and server (auth, copilot)
docs/              THEME_SPEC.md, FD_RAG.md
deliverables/      D1 problem & success snapshot
prompts/           Prompt log
```

## Scripts (root)

| Script                               | What it does                                      |
| ------------------------------------ | ------------------------------------------------- |
| `npm run dev`                        | API + client together                             |
| `npm test`                           | server + client tests                             |
| `npm run lint` / `npm run typecheck` | ESLint (zero warnings) / `tsc` in every workspace |
| `npm run build` / `npm start`        | production builds / run the built API             |
| `npm run ingest -w server`           | upload knowledge-base embeddings to Pinecone      |

## Status

Merged from `feature/front-end` (UI shell) and `feature/fd-rag-app` (RAG backend). Sign-in is real (bcrypt +
SQLite + an HttpOnly session cookie); every app page and `/api/copilot/*` require a signed-in customer or banker.
Forgot-password and Open-an-account are demo forms: they validate input but send nothing.
