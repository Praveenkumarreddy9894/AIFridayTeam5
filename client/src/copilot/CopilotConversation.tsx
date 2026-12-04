import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUp, Check, CircleAlert, Copy, Database, RotateCw, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { COPILOT_QUESTION_MAX_LENGTH, type CopilotSource, type Role } from "@app/shared";
import { useCurrentUser } from "@/auth/useAuth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import type { CopilotStatus } from "@/copilot/copilotApi";
import { useCopilot, type AiChatMessage, type Decision } from "@/copilot/copilotContext";
import { cn } from "@/lib/utils";

/**
 * The Copilot conversation (THEME_SPEC §6.4 / §6.5): thread, suggested questions and composer.
 * Used full-page on /chat and inside the floating chat window. Questions go to POST /api/copilot/ask,
 * which retrieves FD knowledge-base passages (RAG) and answers only from them; every answer shows
 * reasoning steps, cited sources and Approve / Escalate.
 */

const SUGGESTED_PROMPTS: Record<Role, string[]> = {
  customer: [
    "What happens if I don't give a maturity instruction?",
    "What is the penalty for premature withdrawal?",
    "What are the current FD interest rates?",
  ],
  banker: [
    "What happens if a customer gives no maturity instruction?",
    "What is the penalty for premature withdrawal?",
    "What documents are needed to close an FD for a deceased depositor?",
  ],
};

const timeFormat = new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit" });

type CopilotConversationProps = {
  /** id of the message input (must be unique on the page; the skip link may target it). */
  inputId: string;
  /** Tighter layout for the floating window. */
  compact?: boolean;
  /** Focus the message box on mount (the floating window opens straight into typing). */
  focusOnMount?: boolean;
};

export function CopilotConversation({
  inputId,
  compact = false,
  focusOnMount = false,
}: CopilotConversationProps) {
  const { messages, typing, send: sendQuestion, retry, decide } = useCopilot();
  const { data: user } = useCurrentUser();
  const prompts = SUGGESTED_PROMPTS[user?.role ?? "customer"];
  const [draft, setDraft] = useState("");
  const threadRef = useRef<HTMLOListElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focusOnMount) inputRef.current?.focus();
  }, [focusOnMount]);

  // Auto-scroll to the newest message (§6.4 Message Scroller).
  useEffect(() => {
    const el = threadRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, typing]);

  function send(text: string) {
    if (!text.trim() || typing) return;
    sendQuestion(text);
    setDraft("");
    inputRef.current?.focus();
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    send(draft);
  }

  async function copy(m: AiChatMessage) {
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
    <>
      <ol
        ref={threadRef}
        aria-label="Conversation"
        aria-live="polite"
        className={cn(
          "flex flex-1 flex-col gap-4 overflow-y-auto pr-1",
          compact ? "min-h-0" : "min-h-[300px]",
        )}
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
                onRetry={m.prompt ? () => retry(m.prompt ?? "") : undefined}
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
        {prompts.map((p) => (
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
        <label htmlFor={inputId} className="sr-only">
          Message Copilot
        </label>
        <Input
          id={inputId}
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
        {compact
          ? "Answers come only from the FD knowledge base. Verify before acting."
          : "Answers come only from the FD knowledge base (synthetic sample data). Verify before acting; nothing happens without your approval."}
      </p>
    </>
  );
}

export function CopilotStatusBadge({ status }: { status: CopilotStatus | "offline" | undefined }) {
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

/** Knowledge-base file names are internal: drop "(best match: file.md)" and any bare file name. */
function hideFileNames(text: string): string {
  return text
    .replace(/\s*\(best match:[^)]*\)/i, "")
    .replace(/\s*\b[\w.-]+\.(md|txt|pdf)\b(\s*\(page \d+\))?/gi, "");
}

function SourceList({ sources }: { sources: CopilotSource[] }) {
  if (!sources.length) return null;
  return (
    <ul className="flex flex-col gap-1.5" aria-label="Sources">
      {sources.map((s) => (
        <li key={s.ref}>
          <details className="group rounded-[6px] border border-line2 px-2 py-1">
            <summary className="cursor-pointer list-inside font-mono text-[11px] text-muted-foreground">
              [{s.ref}] Source {s.ref}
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
  message: AiChatMessage;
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
        <MessageMeta name="Agent" time={message.time} />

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
              {/* <ol className="flex flex-col gap-1.5">
                {reply.steps.map((step, i) => (
                  <li key={step} className="flex gap-2.5 text-ink2">
                    <span className="font-mono text-xs text-muted-foreground">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    {hideFileNames(step)}
                  </li>
                ))}
              </ol> */}
              <Separator />
              <p className="whitespace-pre-wrap break-words">{hideFileNames(reply.answer)}</p>
              {reply.mode === "retrieval-only" && (
                <p className="text-xs text-muted-foreground">
                  Retrieval-only mode: add an LLM key on the server for written answers.
                </p>
              )}
              {/* <SourceList sources={reply.sources} /> */}
              {/* {reply.decision ? (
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
              )} */}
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
