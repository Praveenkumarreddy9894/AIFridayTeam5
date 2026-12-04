// Knowledge-base loading and chunking (ported from fd-rag-app/lib/embeddings.mjs).
import fs from "node:fs";
import path from "node:path";
import { PDFParse } from "pdf-parse";
import { tableChunksFromPage, type TableCarry } from "./pdfTables";
import type { Chunk, Logger } from "./types";

export const CHUNK_SIZE = 800;
export const CHUNK_OVERLAP = 150;

/** Split text into overlapping pieces so no sentence is lost at a boundary. */
export function chunk(text: string, size = CHUNK_SIZE, overlap = CHUNK_OVERLAP): string[] {
  if (overlap >= size) throw new Error("overlap must be smaller than size");
  const out: string[] = [];
  for (let i = 0; i < text.length; i += size - overlap) {
    out.push(text.slice(i, i + size));
    if (i + size >= text.length) break; // the rest is already inside this chunk's tail
  }
  return out;
}

/**
 * Split markdown at its ## / ### headings, then chunk each section and start every chunk with
 * its heading, so a piece cut from the middle of a section still names its subject
 * (e.g. which fund a "Top 10 holdings" line belongs to).
 */
export function chunkMarkdown(text: string, size = CHUNK_SIZE, overlap = CHUNK_OVERLAP): string[] {
  const sections: { heading: string; lines: string[] }[] = [{ heading: "", lines: [] }];
  for (const line of text.split(/\r?\n/)) {
    if (/^#{2,3}\s/.test(line)) sections.push({ heading: line.replace(/^#+\s*/, "").trim(), lines: [] });
    else sections.at(-1)?.lines.push(line);
  }
  return sections.flatMap(({ heading, lines }) => {
    const body = lines
      .map((l) => l.trimEnd())
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    if (!body) return [];
    return chunk(body, size, overlap).map((c) => (heading ? `${heading}\n${c}` : c));
  });
}

async function readPdfPages(filePath: string): Promise<{ page: number; text: string }[]> {
  const parser = new PDFParse({ data: new Uint8Array(fs.readFileSync(filePath)) });
  try {
    const result = await parser.getText();
    return result.pages.map((p) => ({ page: p.num, text: p.text.replace(/[ \t]+/g, " ").trim() }));
  } finally {
    await parser.destroy();
  }
}

/** Read every .md / .txt / .pdf file in `docsDir` (sorted, so ids are stable) into chunks. */
export async function loadChunks(docsDir: string, log: Logger = () => {}): Promise<Chunk[]> {
  const chunks: Chunk[] = [];
  for (const file of fs.readdirSync(docsDir).sort()) {
    const filePath = path.join(docsDir, file);

    if (/\.(txt|md)$/i.test(file)) {
      const text = fs.readFileSync(filePath, "utf-8");
      (/\.md$/i.test(file) ? chunkMarkdown(text) : chunk(text)).forEach((c, i) => chunks.push({ id: `${file}#${i}`, source: file, text: c }));
    } else if (/\.pdf$/i.test(file)) {
      // Chunk page by page so each chunk knows its page number (used in citations).
      // Rate-table pages are chunked one row per chunk; other pages use normal text chunks.
      const pages = await readPdfPages(filePath);
      const docTitle = file.replace(/\.pdf$/i, "").replace(/[-_]+/g, " ");
      const carry: TableCarry = {}; // carries the table's segment label across pages
      let count = 0;
      let tablePages = 0;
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
        log(`WARNING: no text found in ${file}. It may be a scanned/image-only PDF (needs OCR).`);
      } else {
        log(`   ${file}: ${pages.length} pages (${tablePages} as tables) -> ${count} chunks`);
      }
    } else if (!file.startsWith(".")) {
      log(`Skipping ${file} (supported: .md, .txt, .pdf)`);
    }
  }
  return chunks;
}
