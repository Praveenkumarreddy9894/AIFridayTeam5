> **Merged into the main app.** This is the original README of `feature/fd-rag-app`, kept for reference.
> The code now lives in `server/src/rag/` (TypeScript), the documents in `server/knowledge/`, settings in
> `server/.env`, and the UI is the Copilot chat at `/chat`. Commands: `npm run dev`, `npm run ingest -w server`.
> Endpoints moved to `/api/copilot/ask` and `/api/copilot/search`. See the root README.

# FD Maturity Assistant: sample RAG app (Node.js)

This is a minimal Retrieval-Augmented Generation demo for Case A (Fixed-Deposit maturity servicing).

```
INDEXING (npm.cmd run ingest - once, and again when docs/ changes)
  docs/*.md -> chunks (800 chars, 150 overlap) -> embeddings (all-MiniLM-L6-v2, 384-d) -> Pinecone

QUERYING (every question)
  static/index.html --POST /ask--> server.mjs
     1. embeds the question locally (same MiniLM model)
     2. asks Pinecone for the 4 closest chunks
     3. sends the question and those chunks to the LLM, which answers with [n] citations
```

Without a Pinecone key, the server falls back to an in-memory vector store, built from `docs/` at every start.

## Folder structure

| Path | Purpose |
|---|---|
| `docs/` | Knowledge base (`.md`, `.txt`, `.pdf`) |
| `ingest.mjs` | Indexing script: docs → chunks → embeddings → Pinecone |
| `server.mjs` | Web server and RAG query flow (`/ask`, `/search`) |
| `lib/embeddings.mjs` | Shared chunking and embedding code |
| `lib/vectorStore.mjs` | Vector store: Pinecone or in-memory, same interface |
| `static/index.html` | Browser UI |
| `.env` | Keys and settings (git-ignored). Template: `.env.example` |

## Run

```powershell
cd app
npm.cmd install                  # if npm fails with a certificate error: $env:NODE_OPTIONS="--use-system-ca"; npm.cmd install
copy .env.example .env           # then edit .env: LLM gateway key + Pinecone key
npm.cmd run ingest               # only when using Pinecone: uploads docs/ embeddings
npm.cmd start
```

Then open http://localhost:8000.

## Endpoints

| Endpoint | Body | Returns |
|---|---|---|
| `POST /ask` | `{ "question": "..." }` | `{ answer, sources: [{ref, source, score}] }` |
| `POST /search` | `{ "question": "..." }` | The top chunks and their scores, without calling the LLM. Use it to debug retrieval. |

## Adding knowledge

Drop `.md`, `.txt` or `.pdf` files into `docs/`, then:
- **With Pinecone:** run `npm.cmd run ingest`. It clears the namespace and re-uploads everything. No server restart is needed.
- **Without Pinecone:** restart the server.

Chunks are 800 characters with a 150-character overlap. You can change this in `chunk()` in `lib/embeddings.mjs`.

PDFs are read page by page with `pdf-parse`, so citations show the page, for example `policy.pdf (page 3)`. Scanned (image-only) PDFs contain no text and need OCR first. Ingest prints a warning for them.

## Pinecone details

- **Index:** `fd-rag` (created automatically on first ingest). Serverless on `aws` / `us-east-1`, dimension 384, cosine metric.
- **Namespace:** `fd-docs`.
- **Each record:** `id` = `<file>#<chunk no>`, `values` = 384 numbers, `metadata` = `{ source, text }`.
- **Settings:** index, namespace, cloud and region are configurable in `.env`.
- **If you change the embedding model,** its dimension must match the index. Delete the index in the Pinecone console and re-ingest.

## Notes

- **All documents in `docs/` are synthetic sample data.** Do not add real customer data, which matters more now that the text is stored in a cloud service.
- **Model:** set in `.env`. With `LLM_BASE_URL` set, it uses the internal GenAI lab gateway (default model `genailab-maas-sonnet-4.6`, Anthropic-compatible `/v1/messages`). Otherwise it calls api.anthropic.com directly with `ANTHROPIC_API_KEY`.
