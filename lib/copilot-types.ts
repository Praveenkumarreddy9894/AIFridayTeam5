export type CopilotSource = { id: number; label: string };

export type CopilotAnswer = {
  steps: string[];
  answer: string;
  sources: CopilotSource[];
  /** true when no ANTHROPIC_API_KEY is set and a sample answer was returned */
  sample?: boolean;
};

export type ChatTurn =
  | { role: "user"; text: string }
  | { role: "ai"; data: CopilotAnswer; decision?: "approved" | "escalated" };
