// Table-aware chunking for rate-table PDFs (ported from fd-rag-app/lib/pdfTables.mjs).
//
// A page like this:
//     Less than 1 Cr   30-Jul-10  24-Sep-10  ...        <- header: segment + effective dates (columns)
//     Period  Interest Rate PA  Interest Rate PA ...
//     7 - 14 days      3.00%      3.00%      ...        <- one row per tenure period
//
// becomes one chunk PER ROW, with every rate paired with its date:
//     "Period 7 - 14 days | Less than 1 Cr | 30-Jul-10: 3.00%, 24-Sep-10: 3.00%, ..."
// so a retrieved chunk is understandable on its own.
import type { Chunk } from "./types";

const DATE_RE = /\b\d{1,2}-(?:[A-Za-z]{3}|\d{1,2})-\d{2,4}\b/g; // 30-Jul-10 or 12-01-2022
const VALUE_RE = /^(?:\d+(?:\.\d+)?%,?|-)$/; // 3.00%  8.00%,  -  (dash = no rate)
const NOISE_RE = /Classification\s*-\s*Internal/gi;

type Row = { label: string; values: string[] };

function parseHeader(headerText: string) {
  const joined = headerText.replace(NOISE_RE, " ").replace(/-\s*\n\s*/g, "-"); // "24-Sep-\n10" -> "24-Sep-10"
  const dates = joined.match(DATE_RE) ?? [];
  const segment = joined.replace(DATE_RE, " ").replace(/\s+/g, " ").trim();
  return { dates, segment };
}

function parseRows(bodyText: string): Row[] {
  const rows: Row[] = [];
  let pendingLabel = "";
  for (const raw of bodyText.split("\n")) {
    const line = raw.replace(NOISE_RE, "").trim();
    if (!line || /^(Period|Interest|Rate|PA)\b/i.test(line)) continue;

    const tokens = line.split(/\s+/);
    // Values start at the first token from which every remaining token is a value.
    let start = tokens.length;
    while (start > 0 && VALUE_RE.test(tokens[start - 1] ?? "")) start--;
    const labelPart = tokens.slice(0, start).join(" ");
    const values = tokens.slice(start).filter((t) => t.includes("%") || t === "-");

    if (!values.some((v) => v.includes("%"))) {
      if (!labelPart && rows.length) continue; // stray dashes
      pendingLabel = `${pendingLabel} ${line}`.trim(); // label wrapped onto the next line
      continue;
    }
    const last = rows.at(-1);
    if (!labelPart && !pendingLabel && last) {
      last.values.push(...values); // continuation of the previous row's values
      continue;
    }
    rows.push({ label: `${pendingLabel} ${labelPart}`.trim(), values });
    pendingLabel = "";
  }

  // A cell like "8.00%, 7.75%" (two rates in one cell) was split into two tokens: merge them back.
  for (const row of rows) {
    const merged: string[] = [];
    for (const v of row.values) {
      const prev = merged.at(-1);
      if (prev !== undefined && prev.endsWith(",")) merged[merged.length - 1] = `${prev} ${v}`;
      else merged.push(v);
    }
    row.values = merged;
  }
  return rows;
}

export type TableCarry = { segment?: string };

/** Chunks for one page, or null if the page doesn't look like a dated rate table. */
export function tableChunksFromPage(args: {
  file: string;
  page: number;
  text: string;
  docTitle: string;
  carry: TableCarry;
}): Chunk[] | null {
  const { file, page, text, docTitle, carry } = args;
  const cut = text.search(/\n\s*Period\b/i);
  if (cut < 0) return null;
  const { dates, segment } = parseHeader(text.slice(0, cut));
  const rows = parseRows(text.slice(cut));
  if (dates.length < 2 || rows.length < 3) return null;

  if (segment) carry.segment = segment; // pages without a segment label continue the previous one
  const seg = carry.segment ?? "";
  const range = `${dates[0]} to ${dates.at(-1)}`;

  return rows.map((row, i) => {
    const aligned = row.values.length === dates.length;
    const rates = aligned
      ? row.values.map((v, j) => `${dates[j]}: ${v === "-" ? "not offered" : v}`).join(", ")
      : `effective dates (columns): ${dates.join(", ")}; rates in the same order: ${row.values.join(", ")}`;
    return {
      id: `${file}#p${page}-r${i}`,
      source: `${file} (page ${page})`,
      // What the LLM reads: fully self-contained.
      text:
        `${docTitle}. Deposit amount: ${seg || "not stated"}. ` +
        `FD interest rate (per annum) for deposit period "${row.label}", effective dates ${range}. ` +
        `Rates by effective date: ${rates}.`,
      // What gets embedded for search: short and focused on the row, so "7 to 14 days" matches it.
      embedText:
        `FD interest rate for deposit period ${row.label} (${row.label.replace(/\s-\s/g, " to ")}), ` +
        `${seg}, ${range}`,
    };
  });
}
