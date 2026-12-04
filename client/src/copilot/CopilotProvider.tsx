import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { askCopilot, getCopilotStatus, type CopilotStatus } from "@/copilot/copilotApi";
import {
  CopilotContext,
  describeAskError,
  GREETING,
  type ChatMessage,
  type CopilotState,
  type Decision,
} from "@/copilot/copilotContext";

/**
 * Holds the Copilot conversation for the signed-in session, so it survives moving between pages
 * and opening/closing the floating chat. Unmounted (and so cleared) on sign-out.
 */
export function CopilotProvider({ children }: { children: ReactNode }) {
  const nextId = useRef(1);
  const makeId = () => nextId.current++;

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    { id: 0, role: "ai", text: GREETING, time: new Date() },
  ]);
  const [typing, setTyping] = useState(false);
  const [status, setStatus] = useState<CopilotStatus | "offline" | undefined>(undefined);
  const inflight = useRef<AbortController | null>(null);

  // Cancel any in-flight request on sign-out.
  useEffect(() => () => inflight.current?.abort(), []);

  // Knowledge-base status; polls while the server is still indexing.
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

  const send = useCallback(
    (text: string) => {
      const prompt = text.trim();
      if (!prompt || inflight.current) return;
      setMessages((prev) => [...prev, { id: makeId(), role: "user", text: prompt, time: new Date() }]);
      void ask(prompt);
    },
    [ask],
  );

  const retry = useCallback(
    (prompt: string) => {
      if (!inflight.current) void ask(prompt);
    },
    [ask],
  );

  const decide = useCallback((id: number, decision: Decision) => {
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
  }, []);

  const value = useMemo<CopilotState>(
    () => ({ messages, typing, status, send, retry, decide }),
    [messages, typing, status, send, retry, decide],
  );
  return <CopilotContext.Provider value={value}>{children}</CopilotContext.Provider>;
}
