import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowUp, Check, Copy, RotateCw, Sparkles, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { BrandMark } from "@/components/BrandMark";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";

/**
 * Copilot chat — UI only (THEME_SPEC §6.4 / §6.5). No network calls: replies are clearly labelled
 * placeholder content generated locally. The real AI endpoint replaces `buildSampleReply` in step 7.
 */

const MESSAGE_MAX_LENGTH = 2000;
const SAMPLE_REPLY_DELAY_MS = 600;

type Decision = "approved" | "escalated";

type SampleReply = {
  steps: string[];
  answer: string;
  sources: string[];
  decision?: Decision;
};

type ChatMessage =
  | { id: number; role: "user"; text: string; time: Date }
  | { id: number; role: "ai"; text: string; time: Date; prompt?: string; reply?: SampleReply }
  | { id: number; role: "system"; text: string; time: Date };

const SUGGESTED_PROMPTS = [
  "Why was my last payment flagged?",
  "Summarise my spending this month",
  "Am I eligible for a credit limit increase?",
];

const GREETING =
  "Hi, I'm Copilot. Ask me about your accounts, payments or alerts. I'll show my reasoning and sources, and I never act without your approval.";

function buildSampleReply(): SampleReply {
  return {
    steps: [
      "Read your question and identify what you're asking",
      "Look up the relevant [SAMPLE] records",
      "Draft a plain-language explanation for your review",
    ],
    answer:
      "[SAMPLE ANSWER] This is placeholder text so you can see how an answer will look. No AI is connected yet, and no real account data was used.",
    sources: ["Sample source", "Sample policy"],
  };
}

const timeFormat = new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit" });

export function ChatPage() {
  const nextId = useRef(1);
  const makeId = () => nextId.current++;

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    { id: 0, role: "ai", text: GREETING, time: new Date() },
  ]);
  const [draft, setDraft] = useState("");
  const [typing, setTyping] = useState(false);

  const threadRef = useRef<HTMLOListElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const replyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(replyTimer.current), []);

  // Auto-scroll to the newest message (§6.4 Message Scroller).
  useEffect(() => {
    const el = threadRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, typing]);

  function queueReply(prompt: string) {
    setTyping(true);
    replyTimer.current = setTimeout(() => {
      setTyping(false);
      setMessages((prev) => [
        ...prev,
        { id: makeId(), role: "ai", text: "", time: new Date(), prompt, reply: buildSampleReply() },
      ]);
    }, SAMPLE_REPLY_DELAY_MS);
  }

  function send(text: string) {
    const prompt = text.trim();
    if (!prompt || typing) return;
    setMessages((prev) => [...prev, { id: makeId(), role: "user", text: prompt, time: new Date() }]);
    setDraft("");
    queueReply(prompt);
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
            ? "You approved this suggestion. (UI preview: nothing was executed.)"
            : "You escalated this to a human reviewer. (UI preview: nothing was sent.)",
      },
    ]);
  }

  async function copy(m: Extract<ChatMessage, { role: "ai" }>) {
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
            <Sparkles className="size-5 text-acc-ink" aria-hidden /> Copilot
          </h1>
          <Badge variant="outline">UI preview · sample replies</Badge>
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
                  onRetry={m.prompt ? () => queueReply(m.prompt ?? "") : undefined}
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
                  aria-label="Copilot is typing"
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

        <div className="flex flex-wrap gap-2" role="group" aria-label="Suggested prompts">
          {SUGGESTED_PROMPTS.map((p) => (
            <button
              key={p}
              type="button"
              disabled={typing}
              onClick={() => send(p)}
              className="rounded-full border border-line2 bg-raise px-3 py-1.5 text-xs text-ink2 transition-colors hover:text-foreground disabled:opacity-50"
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
            maxLength={MESSAGE_MAX_LENGTH}
            placeholder="Ask Copilot about your accounts…"
            autoComplete="off"
            className="h-11 flex-1"
          />
          <Button type="submit" size="icon" className="size-11" disabled={!canSend} aria-label="Send message">
            <ArrowUp aria-hidden />
          </Button>
        </form>
        <p className="text-center text-xs text-muted-foreground">
          Copilot only suggests. Nothing happens to your account without your approval.
        </p>
      </main>
    </div>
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

type AiMessageProps = {
  message: Extract<ChatMessage, { role: "ai" }>;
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
            <p>{message.text}</p>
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
              <p>{reply.answer}</p>
              <ul className="flex flex-wrap gap-1.5" aria-label="Sources">
                {reply.sources.map((s, i) => (
                  <li
                    key={s}
                    className="rounded-[6px] border border-line2 px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground"
                  >
                    [{i + 1}] {s}
                  </li>
                ))}
              </ul>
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
          <Button size="sm" variant="ghost" onClick={onCopy}>
            <Copy aria-hidden /> Copy
          </Button>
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
