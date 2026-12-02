import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import type { CopilotAnswer } from "@/lib/copilot-types";

const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-sonnet-5-5";

const SYSTEM = `You are a BFSI (banking, financial services, insurance) copilot inside a bank's internal app.
Always reply with ONLY a JSON object, no prose around it, with this exact shape:
{"steps": string[] (2-4 short reasoning steps), "answer": string (plain-language answer, 2-4 sentences, Indian context: ₹, lakh/crore), "sources": [{"id": number, "label": string}] (data sources you relied on, cite them as [1], [2] in the answer)}
Never invent real customer data. If data is missing, say what you would need. A human must approve any action, so end with the recommended next step.`;

function sample(question: string): CopilotAnswer {
  return {
    sample: true,
    steps: [
      `Parsed the question: "${question.slice(0, 80)}"`,
      "Looked up [SAMPLE] customer transactions for the last 30 days",
      "Compared against the customer's 6-month baseline",
    ],
    answer:
      "This is a sample answer — set ANTHROPIC_API_KEY in .env.local to get live answers from Claude. Spending in [CATEGORY] is [X]% above the usual baseline [1]. Recommend reviewing the flagged transactions before any action [2].",
    sources: [
      { id: 1, label: "txns · last 30 days" },
      { id: 2, label: "risk-policy.pdf §4.2" },
    ],
  };
}

export async function POST(req: Request) {
  const { question, context } = (await req.json()) as { question?: string; context?: string };
  if (!question?.trim()) return NextResponse.json({ error: "question is required" }, { status: 400 });

  if (!process.env.ANTHROPIC_API_KEY) return NextResponse.json(sample(question));

  try {
    const client = new Anthropic();
    const msg = await client.messages.create({
      model: MODEL,
      max_tokens: 1024,
      system: SYSTEM,
      messages: [
        {
          role: "user",
          content: context ? `Context data:\n${context}\n\nQuestion: ${question}` : question,
        },
      ],
    });
    const text = msg.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    const json = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
    return NextResponse.json(JSON.parse(json) as CopilotAnswer);
  } catch (err) {
    console.error("[copilot]", err);
    return NextResponse.json({ error: "Copilot failed. Check the server log." }, { status: 500 });
  }
}
