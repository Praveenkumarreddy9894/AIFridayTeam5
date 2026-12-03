import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUp,
  Check,
  CircleAlert,
  Copy,
  Database,
  RotateCw,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { toast } from "sonner";
import { COPILOT_QUESTION_MAX_LENGTH, type CopilotAnswer, type CopilotSource } from "@app/shared";
import { BrandMark } from "@/components/BrandMark";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { askCopilot, getCopilotStatus, type CopilotStatus } from "@/copilot/copilotApi";
import { ApiError, NETWORK_ERROR_STATUS } from "@/lib/apiClient";

/**
 * FD Copilot chat (THEME_SPEC §6.4 / §6.5). Questions go to POST /api/copilot/ask, which retrieves
 * passages from the Fixed-Deposit knowledge base (RAG) and has Claude answer only from them.
 * Every answer shows its reasoning steps, cited sources, and Approve / Escalate.
 */

type Decision = "approved" | "escalated";

type Reply = CopilotAnswer & { decision?: Decision };

type ChatMessage =
  | { id: number; role: "user"; text: string; time: Date }
  | { id: number; role: "ai"; text: string; time: Date; prompt?: string; reply?: Reply; error?: boolean }
  | { id: number; role: "system"; text: string; time: Date };

type AiMessageType = Extract<ChatMessage, { role: "ai" }>;

const SUGGESTED_PROMPTS = [
  "What happens if a customer gives no maturity instruction?",
  "What is the penalty for premature withdrawal?",
  "What documents are needed to close an FD for a deceased depositor?",
];

const GREETING =
  "Hi, I'm the FD Copilot. Ask me about fixed-deposit maturity, renewal, premature withdrawal or historical rates. " +
  "I answer only from the bank's FD knowledge base, cite every source, and never act without your approval.";

const timeFormat = new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit" });

/** Plain-language error text for a failed ask. Server messages are already safe to show. */
function describeAskError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === NETWORK_ERROR_STATUS)
      return "I couldn't reach the server. Check your connection and retry.";
    if (err.serverMessage) return err.serverMessage;
    if (err.status === 503) return "The knowledge base isn't ready yet. Please retry in a few seconds.";
  }
  return "Something went wrong while answering. Please retry.";
}

export function ChatPage() {
  const nextId = useRef(1);
  const makeId = () => nextId.current++;

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    { id: 0, role: "ai", text: GREETING, time: new Date() },
  ]);
  const [draft, setDraft] = useState("");
  const [typing, setTyping] = useState(false);
  const [status, setStatus] = useState<CopilotStatus | "offline" | undefined>(undefined);

  const threadRef = useRef<HTMLOListElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const inflight = useRef<AbortController | null>(null);

  // Cancel any in-flight request when leaving the page.
  useEffect(() => () => inflight.current?.abort(), []);

  // Knowledge-base status badge; polls while the server is still indexing.
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = async () => {
      try {
        const s = await getCopilotStatus(controller.signal);
        setStatus(s);
        if (s.state === "indexing") timer = setTimeout(() => void load(), 3000);
      } catch {
        if (!controller.signal.aborted) setStatus("offline");
      }
    };
    void load();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, []);

  // Auto-scroll to the newest message (§6.4 Message Scroller).
  useEffect(() => {
    const el = threadRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, typing]);

  const ask = useCallback(async (prompt: string) => {
    const controller = new AbortController();
    inflight.current = controller;
    setTyping(true);
    try {
      const answer = await askCopilot(prompt, controller.signal);
      setMessages((prev) => [
        ...prev,
        { id: makeId(), role: "ai", text: "", time: new Date(), prompt, reply: answer },
      ]);
    } catch (err) {
      if (controller.signal.aborted) return;
      setMessages((prev) => [
        ...prev,
        { id: makeId(), role: "ai", text: describeAskError(err), time: new Date(), prompt, error: true },
      ]);
    } finally {
      if (inflight.current === controller) {
        inflight.current = null;
        setTyping(false);
      }
    }
  }, []);

  function send(text: string) {
    const prompt = text.trim();
    if (!prompt || typing) return;
    setMessages((prev) => [...prev, { id: makeId(), role: "user", text: prompt, time: new Date() }]);
    setDraft("");
    void ask(prompt);
    inputRef.current?.focus();
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    send(draft);
  }

  function decide(id: number, decision: Decision) {
    setMessages((prev) => [
      ...prev.map((m) =>
        m.id === id && m.role === "ai" && m.reply ? { ...m, reply: { ...m.reply, decision } } : m,
      ),
      {
        id: makeId(),
        role: "system",
        time: new Date(),
        text:
          decision === "approved"
            ? "You approved this answer. (Demo: nothing was executed.)"
            : "You escalated this answer to a human reviewer. (Demo: no ticket was created.)",
      },
    ]);
  }

  async function copy(m: AiMessageType) {
    const text = m.reply ? m.reply.answer : m.text;
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copied to clipboard");
    } catch {
      toast.error("Couldn't copy", { description: "Your browser blocked clipboard access." });
    }
  }

  const canSend = draft.trim().length > 0 && !typing;

  return (
    <div className="mx-auto flex h-dvh max-w-4xl flex-col gap-4 p-4 md:p-6">
      <a
        href="#chat-input"
        className="sr-only rounded-md bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50"
      >
        Skip to message box
      </a>

      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="icon" aria-label="Back to home">
            <Link to="/">
              <ArrowLeft aria-hidden />
            </Link>
          </Button>
          <BrandMark />
        </div>
        <ThemeToggle />
      </header>

      <main
        aria-labelledby="chat-title"
        className="glass flex min-h-0 flex-1 flex-col gap-3 rounded-2xl p-4 md:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 id="chat-title" className="flex items-center gap-2 text-xl font-bold tracking-[-0.5px]">
            <Sparkles className="size-5 text-acc-ink" aria-hidden /> FD Copilot
          </h1>
          <StatusBadge status={status} />
        </div>

        <ol
          ref={threadRef}
          aria-label="Conversation"
          aria-live="polite"
          className="flex min-h-[300px] flex-1 flex-col gap-4 overflow-y-auto pr-1"
        >
          <li className="mono-label flex items-center gap-3" aria-hidden>
            <span className="h-px flex-1 bg-line" /> Today <span className="h-px flex-1 bg-line" />
          </li>

          {messages.map((m) => (
            <li key={m.id}>
              {m.role === "user" && <UserBubble text={m.text} time={m.time} />}
              {m.role === "system" && (
                <p className="mx-auto w-fit rounded-lg border border-line2 px-3 py-1.5 text-[13px] text-muted-foreground">
                  {m.text}
                </p>
              )}
              {m.role === "ai" && (
                <AiMessage
                  message={m}
                  disabled={typing}
                  onCopy={() => void copy(m)}
                  onRetry={m.prompt ? () => void ask(m.prompt ?? "") : undefined}
                  onDecide={(d) => decide(m.id, d)}
                />
              )}
            </li>
          ))}

          {typing && (
            <li>
              <div className="flex items-center gap-2.5">
                <AiAvatar />
                <span
                  role="status"
                  aria-label="Copilot is searching the knowledge base"
                  className="flex gap-1 rounded-[16px_16px_16px_4px] border border-edge bg-raise px-3.5 py-3"
                >
                  {[0, 150, 300].map((delay) => (
                    <span
                      key={delay}
                      className="size-1.5 animate-bounce rounded-full bg-muted-foreground"
                      style={{ animationDelay: `${delay}ms` }}
                    />
                  ))}
                </span>
              </div>
            </li>
          )}
        </ol>

        <div
          className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 md:flex-wrap md:overflow-visible"
          role="group"
          aria-label="Suggested questions"
        >
          {SUGGESTED_PROMPTS.map((p) => (
            <button
              key={p}
              type="button"
              disabled={typing}
              onClick={() => send(p)}
              className="shrink-0 whitespace-nowrap rounded-full border border-line2 bg-raise px-3 py-1.5 text-xs text-ink2 md:whitespace-normal transition-colors hover:text-foreground disabled:opacity-50"
            >
              {p}
            </button>
          ))}
        </div>

        <form onSubmit={onSubmit} className="flex items-center gap-2">
          <label htmlFor="chat-input" className="sr-only">
            Message Copilot
          </label>
          <Input
            id="chat-input"
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={COPILOT_QUESTION_MAX_LENGTH}
            placeholder="Ask about FD maturity, renewal, withdrawal or rates…"
            autoComplete="off"
            className="h-11 flex-1"
          />
          <Button type="submit" size="icon" className="size-11" disabled={!canSend} aria-label="Send message">
            <ArrowUp aria-hidden />
          </Button>
        </form>
        <p className="text-center text-xs text-muted-foreground">
          Answers come only from the FD knowledge base (synthetic sample data). Verify before acting; nothing
          happens without your approval.
        </p>
      </main>
    </div>
  );
}

function StatusBadge({ status }: { status: CopilotStatus | "offline" | undefined }) {
  if (status === undefined) return <Badge variant="outline">Connecting…</Badge>;
  if (status === "offline" || status.state === "error") {
    return (
      <Badge variant="danger">
        <CircleAlert aria-hidden /> Knowledge base unavailable
      </Badge>
    );
  }
  if (status.state === "indexing") {
    return (
      <Badge variant="warning">
        <Database aria-hidden /> Indexing knowledge base…
      </Badge>
    );
  }
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <Badge variant="secondary">
        <Database aria-hidden /> {status.passages} passages
      </Badge>
      {status.llm ? (
        <Badge variant="ai">AI answers</Badge>
      ) : (
        <Badge variant="warning" title="No LLM key on the server: answers show the matching passages">
          Retrieval only
        </Badge>
      )}
    </span>
  );
}

function AiAvatar() {
  return (
    <span
      aria-hidden
      className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-acc-soft text-acc-ink"
    >
      ✦
    </span>
  );
}

function MessageMeta({ name, time }: { name: string; time: Date }) {
  return (
    <p className="flex items-baseline gap-2">
      <span className="text-[13px] font-semibold">{name}</span>
      <time dateTime={time.toISOString()} className="font-mono text-[11px] text-muted-foreground">
        {timeFormat.format(time)}
      </time>
    </p>
  );
}

function UserBubble({ text, time }: { text: string; time: Date }) {
  return (
    <div className="flex flex-col items-end gap-1">
      <span className="sr-only">You said:</span>
      <p className="max-w-[80%] whitespace-pre-wrap break-words rounded-[16px_16px_4px_16px] bg-primary px-3.5 py-2.5 text-sm leading-normal text-primary-foreground">
        {text}
      </p>
      <time dateTime={time.toISOString()} className="font-mono text-[11px] text-muted-foreground">
        {timeFormat.format(time)}
      </time>
    </div>
  );
}

function SourceList({ sources }: { sources: CopilotSource[] }) {
  if (!sources.length) return null;
  return (
    <ul className="flex flex-col gap-1.5" aria-label="Sources">
      {sources.map((s) => (
        <li key={s.ref}>
          <details className="group rounded-[6px] border border-line2 px-2 py-1">
            <summary className="cursor-pointer list-inside font-mono text-[11px] text-muted-foreground">
              [{s.ref}] {s.source}
              <span className="sr-only">, relevance</span> · {s.score.toFixed(2)}
            </summary>
            <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-normal text-ink2">
              {s.excerpt}
            </p>
          </details>
        </li>
      ))}
    </ul>
  );
}

type AiMessageProps = {
  message: AiMessageType;
  disabled: boolean;
  onCopy: () => void;
  onRetry?: () => void;
  onDecide: (d: Decision) => void;
};

function AiMessage({ message, disabled, onCopy, onRetry, onDecide }: AiMessageProps) {
  const { reply } = message;
  return (
    <article aria-label="Copilot message" className="flex max-w-[88%] gap-2.5">
      <AiAvatar />
      <div className="flex min-w-0 flex-col gap-1.5">
        <MessageMeta name="Copilot" time={message.time} />

        <div className="rounded-[16px_16px_16px_4px] border border-edge bg-raise px-3.5 py-3 text-sm leading-normal">
          {!reply ? (
            message.error ? (
              <p role="alert" className="flex items-start gap-2">
                <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warn-ink" aria-hidden />
                {message.text}
              </p>
            ) : (
              <p>{message.text}</p>
            )
          ) : (
            <div className="flex flex-col gap-3">
              <p className="mono-label">Reasoning · {reply.steps.length} steps</p>
              <ol className="flex flex-col gap-1.5">
                {reply.steps.map((step, i) => (
                  <li key={step} className="flex gap-2.5 text-ink2">
                    <span className="font-mono text-xs text-muted-foreground">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    {step}
                  </li>
                ))}
              </ol>
              <Separator />
              <p className="whitespace-pre-wrap break-words">{reply.answer}</p>
              {reply.mode === "retrieval-only" && (
                <p className="text-xs text-muted-foreground">
                  Retrieval-only mode: add an LLM key on the server for written answers.
                </p>
              )}
              <SourceList sources={reply.sources} />
              {reply.decision ? (
                <p className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
                  {reply.decision === "approved" ? (
                    <>
                      <Check className="size-4 text-ok-ink" aria-hidden /> Approved
                    </>
                  ) : (
                    <>
                      <TriangleAlert className="size-4 text-warn-ink" aria-hidden /> Escalated
                    </>
                  )}
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => onDecide("approved")}>
                    Approve
                  </Button>
                  <Button size="sm" variant="destructive" onClick={() => onDecide("escalated")}>
                    Escalate
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex gap-1">
          {!message.error && (
            <Button size="sm" variant="ghost" onClick={onCopy}>
              <Copy aria-hidden /> Copy
            </Button>
          )}
          {onRetry && (
            <Button size="sm" variant="ghost" onClick={onRetry} disabled={disabled}>
              <RotateCw aria-hidden /> Retry
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
