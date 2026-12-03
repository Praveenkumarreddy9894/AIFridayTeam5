import { createBrowserRouter } from "react-router-dom";
import { ThemePreview } from "@/app/ThemePreview";
import { ChatPage } from "@/pages/Chat";
import { LoginPage } from "@/pages/Login";

// Opt in to v7 behaviour now so the eventual upgrade is a no-op (and dev has no future-flag warnings).
export const routerFuture = { v7_startTransition: true } as const;

export const router = createBrowserRouter(
  [
    { path: "/login", element: <LoginPage /> },
    // FD Copilot (RAG over the FD knowledge base); becomes a protected route once auth lands (step 4).
    { path: "/chat", element: <ChatPage /> },
    // TEMPORARY: theme showcase until the protected app shell lands (steps 4/6).
    { path: "/", element: <ThemePreview /> },
  ],
  {
    future: {
      v7_relativeSplatPath: true,
      v7_fetcherPersist: true,
      v7_normalizeFormMethod: true,
      v7_partialHydration: true,
      v7_skipActionErrorRevalidation: true,
    },
  },
);
