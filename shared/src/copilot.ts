import { z } from "zod";

/** Max characters in one Copilot question (client input cap and server validation). */
export const COPILOT_QUESTION_MAX_LENGTH = 2000;

export const copilotAskSchema = z.object({
  question: z
    .string()
    .trim()
    .min(1, "Enter a question")
    .max(COPILOT_QUESTION_MAX_LENGTH, `Question must be at most ${COPILOT_QUESTION_MAX_LENGTH} characters`),
});
export type CopilotAskInput = z.infer<typeof copilotAskSchema>;

export const copilotSourceSchema = z.object({
  /** 1-based citation number used as [n] in the answer. */
  ref: z.number().int().min(1),
  /** File name, with page for PDFs, e.g. "policy.pdf (page 3)". */
  source: z.string(),
  /** Retrieval similarity (cosine for vectors, normalised for keyword search). */
  score: z.number(),
  /** Short excerpt of the retrieved chunk. */
  excerpt: z.string(),
});
export type CopilotSource = z.infer<typeof copilotSourceSchema>;

export const copilotAnswerSchema = z.object({
  answer: z.string(),
  steps: z.array(z.string()),
  sources: z.array(copilotSourceSchema),
  /** "llm": answered by Claude from the context. "retrieval-only": no LLM key, excerpts shown instead. */
  mode: z.enum(["llm", "retrieval-only"]),
  /** Which retriever served the request, e.g. "Pinecone" / "in-memory vectors" / "keyword". */
  retriever: z.string(),
});
export type CopilotAnswer = z.infer<typeof copilotAnswerSchema>;
