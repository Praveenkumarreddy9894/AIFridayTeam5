import { Sparkles } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { CopilotConversation, CopilotStatusBadge } from "@/copilot/CopilotConversation";
import { useCopilot } from "@/copilot/copilotContext";

/** Full-page FD Copilot. Shares its conversation with the floating chat window. */
export function ChatPage() {
  const { status } = useCopilot();
  return (
    <AppShell wide={false} fullHeight skipTo="chat-input" skipLabel="Skip to message box">
      <main
        aria-labelledby="chat-title"
        className="glass flex min-h-0 flex-1 flex-col gap-3 rounded-2xl p-4 md:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 id="chat-title" className="flex items-center gap-2 text-xl font-bold tracking-[-0.5px]">
            <Sparkles className="size-5 text-acc-ink" aria-hidden /> FD Copilot
          </h1>
          <CopilotStatusBadge status={status} />
        </div>
        <CopilotConversation inputId="chat-input" />
      </main>
    </AppShell>
  );
}
