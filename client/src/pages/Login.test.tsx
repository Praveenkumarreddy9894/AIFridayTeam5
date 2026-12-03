import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { routerFuture } from "@/app/router";
import { ThemeProvider } from "@/components/ThemeProvider";
import { LoginPage } from "@/pages/Login";

const USER = { id: "u_1", name: "[Sample User]", email: "user@example.test", role: "user" };

/** Network-level stub: exercises the real authApi + apiClient (response parsing, Retry-After, schema check). */
const fetchMock = vi.fn<typeof fetch>();

function respondWith(status: number, body?: unknown, headers: Record<string, string> = {}) {
  fetchMock.mockImplementation(async () =>
    body === undefined
      ? new Response(null, { status, headers })
      : new Response(JSON.stringify(body), {
          status,
          headers: { "Content-Type": "application/json", ...headers },
        }),
  );
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

function renderLogin(url = "/login") {
  const router = createMemoryRouter(
    [
      { path: "/login", element: <LoginPage /> },
      { path: "/", element: <p>Home page</p> },
      { path: "/profile", element: <p>Profile page</p> },
    ],
    { initialEntries: [url] },
  );
  render(
    <ThemeProvider>
      <RouterProvider router={router} future={routerFuture} />
    </ThemeProvider>,
  );
  return router;
}

const usernameInput = () => screen.getByLabelText(/^Username/);
const passwordInput = () => screen.getByLabelText(/^Password/);
const submit = () => screen.getByRole("button", { name: /sign in/i });

async function fillAndSubmit(identifier: string, password: string) {
  const u = userEvent.setup();
  await u.type(usernameInput(), identifier);
  await u.type(passwordInput(), password);
  await u.click(submit());
  return u;
}

describe("LoginPage", () => {
  it("shows inline errors with aria-invalid and does not call the API when empty", async () => {
    renderLogin();
    await userEvent.setup().click(submit());

    expect(await screen.findByText("Enter your username")).toBeInTheDocument();
    expect(screen.getByText("Enter your password")).toBeInTheDocument();
    expect(usernameInput()).toHaveAttribute("aria-invalid", "true");
    expect(passwordInput()).toHaveAttribute("aria-invalid", "true");
    expect(usernameInput()).toHaveAccessibleDescription(/Enter your username/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("toggles password visibility", async () => {
    renderLogin();
    const u = userEvent.setup();
    expect(passwordInput()).toHaveAttribute("type", "password");
    await u.click(screen.getByRole("button", { name: "Show password" }));
    expect(passwordInput()).toHaveAttribute("type", "text");
    await u.click(screen.getByRole("button", { name: "Hide password" }));
    expect(passwordInput()).toHaveAttribute("type", "password");
  });

  it("posts trimmed credentials with cookies and follows a safe internal redirect", async () => {
    respondWith(200, USER);
    const router = renderLogin("/login?redirect=%2Fprofile");
    const u = userEvent.setup();

    await u.type(usernameInput(), "  user@example.test ");
    await u.type(passwordInput(), "correct horse battery");
    await u.click(screen.getByLabelText("Keep me signed in"));
    await u.click(submit());

    expect(await screen.findByText("Profile page")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/profile");

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("/api/auth/login");
    expect(init?.method).toBe("POST");
    expect(init?.credentials).toBe("include");
    expect(JSON.parse(String(init?.body))).toEqual({
      identifier: "user@example.test",
      password: "correct horse battery",
      remember: true,
    });
  });

  it("ignores an external redirect target (open-redirect guard)", async () => {
    respondWith(200, USER);
    renderLogin("/login?redirect=%2F%2Fevil.example");
    await fillAndSubmit("user@example.test", "correct horse battery");
    expect(await screen.findByText("Home page")).toBeInTheDocument();
  });

  it("shows one generic error on bad credentials, clears and focuses the password", async () => {
    respondWith(401, { error: "Invalid credentials" });
    renderLogin();
    await fillAndSubmit("someone@example.test", "wrong password here");

    expect(await screen.findByRole("alert")).toHaveTextContent("Those details don't match our records");
    expect(passwordInput()).toHaveValue("");
    expect(passwordInput()).toHaveFocus();
  });

  it("shows the lockout message with the Retry-After wait", async () => {
    respondWith(429, { error: "Too many attempts" }, { "Retry-After": "120" });
    renderLogin();
    await fillAndSubmit("someone@example.test", "wrong password here");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Sign-in temporarily paused");
    expect(alert).toHaveTextContent("Try again in 2 minutes.");
  });

  it("treats an unexpected response shape as a failure (does not navigate)", async () => {
    respondWith(200, { id: "u_1", role: "superuser" });
    renderLogin();
    await fillAndSubmit("user@example.test", "correct horse battery");

    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong");
    expect(screen.queryByText("Home page")).not.toBeInTheDocument();
  });

  it("explains when the server can't be reached", async () => {
    fetchMock.mockImplementation(async () => Promise.reject(new TypeError("Failed to fetch")));
    renderLogin();
    await fillAndSubmit("user@example.test", "correct horse battery");

    expect(await screen.findByRole("alert")).toHaveTextContent("Can't reach the server");
  });
});
