import { z } from "zod";
import { copilotAnswerSchema, type CopilotAnswer } from "@app/shared";
import { apiRequest } from "@/lib/apiClient";

/** POST /api/copilot/ask → a grounded answer with reasoning steps and cited knowledge-base passages. */
export async function askCopilot(question: string, signal?: AbortSignal): Promise<CopilotAnswer> {
  const data = await apiRequest("/api/copilot/ask", { method: "POST", body: { question }, signal });
  // Never trust the response shape blindly.
  return copilotAnswerSchema.parse(data);
}

const copilotStatusSchema = z.discriminatedUnion("state", [
  z.object({ state: z.literal("indexing") }),
  z.object({
    state: z.literal("ready"),
    retriever: z.string(),
    passages: z.number(),
    llm: z.string().nullable(),
  }),
  z.object({ state: z.literal("error"), error: z.string() }),
]);
export type CopilotStatus = z.infer<typeof copilotStatusSchema>;

/** GET /api/copilot/status → whether the knowledge base is indexed and an LLM is configured. */
export async function getCopilotStatus(signal?: AbortSignal): Promise<CopilotStatus> {
  return copilotStatusSchema.parse(await apiRequest("/api/copilot/status", { signal }));
}
