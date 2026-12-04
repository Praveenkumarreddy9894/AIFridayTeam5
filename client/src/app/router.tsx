import { createBrowserRouter } from "react-router-dom";
import { RedirectIfSignedIn, RequireAuth } from "@/auth/guards";
import { ThemePreview } from "@/app/ThemePreview";
import { GoalFormPage } from "@/goals/GoalFormPage";
import { PrepPage } from "@/goals/PrepPage";
import { ChatPage } from "@/pages/Chat";
import { ForgotPasswordPage } from "@/pages/ForgotPassword";
import { HomePage } from "@/pages/Home";
import { InfoPage } from "@/pages/InfoPage";
import { LoginPage } from "@/pages/Login";
import { NotFoundPage } from "@/pages/NotFound";
import { RegisterPage } from "@/pages/Register";

// Opt in to v7 behaviour now so the eventual upgrade is a no-op (and dev has no future-flag warnings).
export const routerFuture = { v7_startTransition: true } as const;

export const routes = [
  // Public pages.
  {
    path: "/login",
    element: (
      <RedirectIfSignedIn>
        <LoginPage />
      </RedirectIfSignedIn>
    ),
  },
  { path: "/forgot-password", element: <ForgotPasswordPage /> },
  { path: "/register", element: <RegisterPage /> },
  { path: "/help", element: <InfoPage page="help" /> },
  { path: "/security", element: <InfoPage page="security" /> },
  { path: "/privacy", element: <InfoPage page="privacy" /> },
  { path: "/terms", element: <InfoPage page="terms" /> },

  // Everything else needs a signed-in customer or banker; signed-out visitors land on /login.
  {
    element: <RequireAuth />,
    children: [
      { path: "/", element: <HomePage /> },
      { path: "/chat", element: <ChatPage /> },
      { path: "/goals/new", element: <GoalFormPage /> },
      { path: "/goals/:id/edit", element: <GoalFormPage /> },
      { path: "/prep", element: <PrepPage /> },
      { path: "/theme", element: <ThemePreview /> },
    ],
  },
  { path: "*", element: <NotFoundPage /> },
];

export const router = createBrowserRouter(routes, {
  future: {
    v7_relativeSplatPath: true,
    v7_fetcherPersist: true,
    v7_normalizeFormMethod: true,
    v7_partialHydration: true,
    v7_skipActionErrorRevalidation: true,
  },
});
