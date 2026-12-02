"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, Check, Sparkles, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { ChatTurn, CopilotAnswer } from "@/lib/copilot-types";

/** Copilot pattern (THEME_SPEC §6.5): reasoning steps · answer · sources · Approve / Escalate */
export function Copilot({
  suggestions = ["Why was this transaction flagged?", "Summarise this customer's risk", "Draft a reply to the customer"],
  context,
  className,
}: {
  suggestions?: string[];
  /** optional data passed to the model with every question (e.g. JSON of the selected record) */
  context?: string;
  className?: string;
}) {
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // braces matter: newer browsers return a Promise from scrollIntoView, which React would treat as a cleanup fn
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [turns, loading]);

  async function ask(q: string) {
    const question = q.trim();
    if (!question || loading) return;
    setInput("");
    setTurns((t) => [...t, { role: "user", text: question }]);
    setLoading(true);
    try {
      const res = await fetch("/api/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, context }),
      });
      const data = (await res.json()) as CopilotAnswer & { error?: string };
      if (!res.ok || data.error) throw new Error(data.error ?? "Request failed");
      setTurns((t) => [...t, { role: "ai", data }]);
    } catch (e) {
      toast.error("Copilot error", { description: (e as Error).message });
    } finally {
      setLoading(false);
    }
  }

  function decide(i: number, decision: "approved" | "escalated") {
    setTurns((t) => t.map((turn, j) => (j === i && turn.role === "ai" ? { ...turn, decision } : turn)));
    toast.success(decision === "approved" ? "Approved" : "Escalated to reviewer");
  }

  return (
    <div className={cn("flex min-h-0 flex-1 flex-col gap-3", className)}>
      <div className="min-h-60 flex-1 space-y-3 overflow-y-auto pr-1" aria-live="polite">
        {turns.length === 0 && (
          <p className="text-[13px] text-muted-foreground">Ask about a customer, transaction or policy. Every answer shows its reasons and sources.</p>
        )}
        {turns.map((t, i) =>
          t.role === "user" ? (
            <div key={i} className="ml-auto w-fit max-w-[80%] rounded-[16px_16px_4px_16px] bg-primary px-3.5 py-2 text-sm text-primary-foreground">
              {t.text}
            </div>
          ) : (
            <div key={i} className="max-w-[92%] space-y-2.5 rounded-[16px_16px_16px_4px] border border-edge bg-raise p-3.5">
              <p className="mono-label">Reasoning · {t.data.steps.length} steps</p>
              <ol className="space-y-1 text-[13px] text-muted-foreground">
                {t.data.steps.map((s, k) => (
                  <li key={k} className="flex gap-2">
                    <span className="font-mono text-acc-ink">{String(k + 1).padStart(2, "0")}</span>
                    {s}
                  </li>
                ))}
              </ol>
              <div className="h-px bg-line" />
              <p className="text-sm leading-relaxed">{t.data.answer}</p>
              <div className="flex flex-wrap gap-1.5">
                {t.data.sources.map((s) => (
                  <span key={s.id} className="rounded-md border border-border px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                    [{s.id}] {s.label}
                  </span>
                ))}
                {t.data.sample && <Badge variant="warning">Sample</Badge>}
              </div>
              {t.decision ? (
                <Badge variant={t.decision === "approved" ? "success" : "warning"}>
                  {t.decision === "approved" ? <Check /> : <TriangleAlert />}
                  {t.decision === "approved" ? "Approved" : "Escalated"}
                </Badge>
              ) : (
                <div className="flex gap-2 pt-1">
                  <Button size="sm" onClick={() => decide(i, "approved")}>Approve</Button>
                  <Button size="sm" variant="destructive" onClick={() => decide(i, "escalated")}>Escalate</Button>
                </div>
              )}
            </div>
          )
        )}
        {loading && (
          <div className="flex items-center gap-1.5 px-1" role="status" aria-label="Copilot is thinking">
            {[0, 1, 2].map((d) => (
              <span key={d} className="size-1.5 animate-pulse rounded-full bg-muted-foreground" style={{ animationDelay: `${d * 150}ms` }} />
            ))}
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {suggestions.map((s) => (
          <button key={s} type="button" onClick={() => ask(s)} className="rounded-full border border-border bg-raise px-2.5 py-1 text-xs hover:text-foreground text-muted-foreground transition-colors">
            <Sparkles className="mr-1 inline size-3 text-acc-ink" />
            {s}
          </button>
        ))}
      </div>

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          ask(input);
        }}
      >
        <label htmlFor="copilot-input" className="sr-only">Ask Copilot</label>
        <Input id="copilot-input" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask Copilot…" className="h-11" />
        <Button type="submit" size="icon" className="size-11" aria-label="Send" disabled={loading || !input.trim()}>
          <ArrowUp />
        </Button>
      </form>
    </div>
  );
}
