import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Dialog } from "radix-ui";
import { Maximize2, MessageCircle, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CopilotConversation, CopilotStatusBadge } from "@/copilot/CopilotConversation";
import { useCopilot } from "@/copilot/copilotContext";
import { cn } from "@/lib/utils";

/**
 * Floating "chat with the FD Copilot" button (bottom-right) on every signed-in page except /chat.
 * Opens a non-modal chat window that shares its conversation with the full /chat page.
 * Esc or the close button closes it and returns focus to the launcher.
 */
export function CopilotLauncher() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const { status, typing } = useCopilot();

  if (pathname === "/chat") return null;

  return (
    <Dialog.Root open={open} onOpenChange={setOpen} modal={false}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          aria-label={open ? "Close FD Copilot chat" : "Open FD Copilot chat"}
          className={cn(
            "fixed bottom-5 right-5 z-40 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground",
            "shadow-[inset_0_1px_0_rgba(255,255,255,.35),0_14px_34px_var(--acc-soft)] transition-transform duration-150 ease-out hover:scale-105",
            "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-acc-soft md:bottom-7 md:right-7",
          )}
        >
          {open ? <X className="size-6" aria-hidden /> : <MessageCircle className="size-6" aria-hidden />}
          {!open && typing && (
            <span className="absolute right-1 top-1 size-3 rounded-full border-2 border-primary bg-primary-foreground" />
          )}
        </button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Content
          // Keep the window open while the user works on the page behind it.
          onInteractOutside={(e) => e.preventDefault()}
          // The conversation focuses its message box itself; skip Radix's "first focusable" default.
          onOpenAutoFocus={(e) => e.preventDefault()}
          className={cn(
            "glass fixed z-40 flex flex-col gap-3 rounded-2xl p-4",
            "inset-x-3 bottom-24 top-3 sm:inset-x-auto sm:right-5 sm:top-auto sm:h-[min(640px,calc(100dvh-8rem))] sm:w-[400px]",
            "md:bottom-28 md:right-7",
          )}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 flex-col gap-1">
              <Dialog.Title className="flex items-center gap-2 text-base font-bold tracking-[-0.3px]">
                <Sparkles className="size-4 text-acc-ink" aria-hidden /> FD Copilot
              </Dialog.Title>
              <Dialog.Description className="sr-only">
                Ask questions about fixed deposits. Answers come from the bank&apos;s FD knowledge base with
                sources.
              </Dialog.Description>
              <CopilotStatusBadge status={status} />
            </div>
            <div className="flex shrink-0 gap-1">
              <Button asChild variant="ghost" size="icon" className="size-9" aria-label="Open full-page chat">
                <Link to="/chat" onClick={() => setOpen(false)}>
                  <Maximize2 aria-hidden />
                </Link>
              </Button>
              <Dialog.Close asChild>
                <Button variant="ghost" size="icon" className="size-9" aria-label="Close chat">
                  <X aria-hidden />
                </Button>
              </Dialog.Close>
            </div>
          </div>
          <CopilotConversation inputId="copilot-widget-input" compact focusOnMount />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
