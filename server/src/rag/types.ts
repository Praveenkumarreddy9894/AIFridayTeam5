/** One retrievable piece of a knowledge-base document. */
export type Chunk = {
  id: string;
  /** File name, with page for PDFs: "policy.pdf (page 3)". Shown as the citation. */
  source: string;
  /** What the LLM reads. */
  text: string;
  /** Optional shorter text used for search instead of `text` (rate-table rows). */
  embedText?: string;
};

export type Hit = { source: string; text: string; score: number };

/** Anything that can rank chunks for a question. */
export type Retriever = {
  readonly label: string;
  search(question: string, topK: number): Promise<Hit[]>;
};

export type Logger = (message: string) => void;
