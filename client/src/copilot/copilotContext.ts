import { createContext, useContext } from "react";
import type { CopilotAnswer } from "@app/shared";
import type { CopilotStatus } from "@/copilot/copilotApi";
import { ApiError, NETWORK_ERROR_STATUS } from "@/lib/apiClient";

export type Decision = "approved" | "escalated";

export type Reply = CopilotAnswer & { decision?: Decision };

export type ChatMessage =
  | { id: number; role: "user"; text: string; time: Date }
  | { id: number; role: "ai"; text: string; time: Date; prompt?: string; reply?: Reply; error?: boolean }
  | { id: number; role: "system"; text: string; time: Date };

export type AiChatMessage = Extract<ChatMessage, { role: "ai" }>;

export type CopilotState = {
  messages: ChatMessage[];
  /** A question is being answered. */
  typing: boolean;
  /** Knowledge-base status; undefined while loading, "offline" when unreachable. */
  status: CopilotStatus | "offline" | undefined;
  /** Adds the question to the thread and asks it. Ignored while another answer is pending. */
  send: (text: string) => void;
  /** Re-asks a question without adding a new user bubble. */
  retry: (prompt: string) => void;
  decide: (messageId: number, decision: Decision) => void;
};

export const CopilotContext = createContext<CopilotState | null>(null);

/** The one Copilot conversation shared by the /chat page and the floating chat window. */
export function useCopilot(): CopilotState {
  const ctx = useContext(CopilotContext);
  if (!ctx) throw new Error("useCopilot must be used inside <CopilotProvider>");
  return ctx;
}

export const GREETING =
  "Hi, I'm the FD Copilot. Ask me about fixed-deposit maturity, renewal, premature withdrawal or rates. " +
  "I answer only from the bank's FD knowledge base, cite every source, and never act without your approval.";

/** Plain-language error text for a failed ask. Server messages are already safe to show. */
export function describeAskError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === NETWORK_ERROR_STATUS)
      return "I couldn't reach the server. Check your connection and retry.";
    if (err.serverMessage) return err.serverMessage;
    if (err.status === 503) return "The knowledge base isn't ready yet. Please retry in a few seconds.";
  }
  return "Something went wrong while answering. Please retry.";
}
