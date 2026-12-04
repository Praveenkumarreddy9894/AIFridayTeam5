import { describe, expect, it } from "vitest";
import { chunk, chunkMarkdown, loadChunks } from "../../src/rag/documents";
import { tableChunksFromPage } from "../../src/rag/pdfTables";
import { createKeywordIndex, tokenize } from "../../src/rag/keywordIndex";
import { KNOWLEDGE_DIR } from "./helpers";

describe("chunk", () => {
  it("splits with overlap and covers the whole text", () => {
    const text = "x".repeat(2000);
    const parts = chunk(text, 800, 150);
    expect(parts.map((p) => p.length)).toEqual([800, 800, 700]);
  });

  it("rejects an overlap that would never advance", () => {
    expect(() => chunk("abc", 10, 10)).toThrow();
  });
});

describe("chunkMarkdown", () => {
  it("starts every chunk of a long section with its heading", () => {
    const md = `# Title\n\nIntro.\n\n## Demo Fund\n\n${"Holdings line. ".repeat(80)}\n\n## Empty\n\n### Q1\nAnswer.`;
    const parts = chunkMarkdown(md, 400, 50);
    expect(parts[0]).toBe("# Title\n\nIntro.");
    const fund = parts.filter((p) => p.startsWith("Demo Fund\n"));
    expect(fund.length).toBeGreaterThan(1);
    expect(parts.at(-1)).toBe("Q1\nAnswer.");
    expect(parts.some((p) => p.startsWith("Empty"))).toBe(false);
  });
});

describe("tableChunksFromPage", () => {
  const page = [
    "Less than 1 Cr 30-Jul-10 24-Sep-10",
    "Period Interest Rate PA Interest Rate PA",
    "7 - 14 days 3.00% 3.25%",
    "15 - 29 days 3.50% -",
    "30 - 45 days 4.00% 4.10%",
  ].join("\n");

  it("turns each rate row into a self-contained chunk with dates paired to rates", () => {
    const carry = {};
    const rows = tableChunksFromPage({ file: "rates.pdf", page: 2, text: page, docTitle: "Rates", carry });
    expect(rows).toHaveLength(3);
    expect(rows?.[0]?.source).toBe("rates.pdf (page 2)");
    expect(rows?.[0]?.text).toContain("30-Jul-10: 3.00%, 24-Sep-10: 3.25%");
    expect(rows?.[1]?.text).toContain("24-Sep-10: not offered");
    expect(rows?.[0]?.embedText).toContain("7 to 14 days");
    expect(carry).toEqual({ segment: "Less than 1 Cr" });
  });

  it("returns null for ordinary text pages", () => {
    expect(
      tableChunksFromPage({ file: "a.pdf", page: 1, text: "Just prose.", docTitle: "A", carry: {} }),
    ).toBeNull();
  });
});

describe("loadChunks (real knowledge base)", () => {
  it("loads the markdown policies and the rate-table PDF", async () => {
    const chunks = await loadChunks(KNOWLEDGE_DIR);
    const sources = new Set(chunks.map((c) => c.source.replace(/ \(page \d+\)$/, "")));
    expect(sources).toEqual(
      new Set([
        "Historical-FD-Rates-Less-than-Rs-3-Crs.pdf",
        "fd_faq.md",
        "fd_interest_rates.md",
        "fd_maturity_policy.md",
        "mf_faq.md",
        "premature_withdrawal_and_closure.md",
      ]),
    );
    expect(chunks.some((c) => c.embedText?.startsWith("FD interest rate for deposit period"))).toBe(true);
    expect(new Set(chunks.map((c) => c.id)).size).toBe(chunks.length);
  });
});

describe("keyword index", () => {
  it("drops stop words and keeps decimals", () => {
    expect(tokenize("What is the 7.25% rate?")).toEqual(["7.25", "rate"]);
  });

  it("ranks the most relevant chunk first with a 0..1 score", async () => {
    const index = createKeywordIndex([
      { id: "a", source: "a.md", text: "Premature withdrawal penalty is 1% per annum." },
      { id: "b", source: "b.md", text: "Auto-renewal happens at maturity." },
    ]);
    const hits = await index.search("penalty for premature withdrawal", 5);
    expect(hits.map((h) => h.source)).toEqual(["a.md"]);
    expect(hits[0]?.score).toBe(1);
    expect(await index.search("the of and", 5)).toEqual([]);
  });
});
