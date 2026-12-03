// Shared document loading, chunking and embedding.
// Used by ingest.mjs (to index documents) and server.mjs (to embed questions).
import fs from "node:fs";
import path from "node:path";
import { pipeline } from "@huggingface/transformers";
import { PDFParse } from "pdf-parse";
import { tableChunksFromPage } from "./pdfTables.mjs";

export const EMBEDDING_MODEL = "Xenova/all-MiniLM-L6-v2";
export const EMBEDDING_DIMENSION = 384; // MiniLM outputs 384 numbers per text

// Split text into overlapping pieces so no sentence is lost at a boundary.
export function chunk(text, size = 800, overlap = 150) {
  const out = [];
  for (let i = 0; i < text.length; i += size - overlap) out.push(text.slice(i, i + size));
  return out;
}

// Extract text from a PDF, one entry per page: [{ page, text }].
async function readPdfPages(filePath) {
  const parser = new PDFParse({ data: new Uint8Array(fs.readFileSync(filePath)) });
  try {
    const result = await parser.getText();
    return result.pages.map((p) => ({ page: p.num, text: p.text.replace(/[ \t]+/g, " ").trim() }));
  } finally {
    await parser.destroy();
  }
}

// Read every .md / .txt / .pdf file in docsDir and return [{ id, source, text }].
export async function loadChunks(docsDir = "docs") {
  const chunks = [];
  for (const file of fs.readdirSync(docsDir)) {
    const filePath = path.join(docsDir, file);

    if (/\.(txt|md)$/i.test(file)) {
      const text = fs.readFileSync(filePath, "utf-8");
      chunk(text).forEach((c, i) => chunks.push({ id: `${file}#${i}`, source: file, text: c }));

    } else if (/\.pdf$/i.test(file)) {
      // Chunk page by page so each chunk knows its page number (used in citations).
      // Rate-table pages are chunked one row per chunk; other pages use normal text chunks.
      const pages = await readPdfPages(filePath);
      const docTitle = file.replace(/\.pdf$/i, "").replace(/[-_]+/g, " ");
      const carry = {}; // carries the table's segment label (e.g. "Less than 1 Cr") across pages
      let count = 0, tablePages = 0;
      for (const { page, text } of pages) {
        if (!text) continue;
        const rows = tableChunksFromPage({ file, page, text, docTitle, carry });
        if (rows) {
          chunks.push(...rows);
          count += rows.length;
          tablePages++;
          continue;
        }
        chunk(text).forEach((c, i) => {
          chunks.push({ id: `${file}#p${page}-${i}`, source: `${file} (page ${page})`, text: c });
          count++;
        });
      }
      if (count === 0) {
        console.warn(`WARNING: no text found in ${file}. It may be a scanned/image-only PDF (needs OCR).`);
      } else {
        console.log(`   ${file}: ${pages.length} pages (${tablePages} as tables) -> ${count} chunks`);
      }

    } else {
      console.warn(`Skipping ${file} (supported: .md, .txt, .pdf)`);
    }
  }
  return chunks;
}

// Load the embedding model once and reuse it (first run downloads ~25 MB).
let embedderPromise;
export async function embed(texts) {
  embedderPromise ??= pipeline("feature-extraction", EMBEDDING_MODEL);
  const embedder = await embedderPromise;
  // normalize: true => vectors have length 1, so cosine similarity == dot product
  return (await embedder(texts, { pooling: "mean", normalize: true })).tolist();
}
