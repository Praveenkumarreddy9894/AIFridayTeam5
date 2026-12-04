import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LoginPage } from "@/pages/Login";
import { jsonResponse, renderRoutes } from "@/test/render";

const CUSTOMER = { id: "u_1", name: "[Sample Customer]", email: "user@example.test", role: "customer" };
const BANKER = { id: "u_2", name: "[Sample Banker]", email: "staff@example.test", role: "banker" };

/** Network-level stub: exercises the real authApi + apiClient (response parsing, Retry-After, schema check). */
const fetchMock = vi.fn<typeof fetch>();

function respondWith(status: number, body?: unknown, headers: Record<string, string> = {}) {
  fetchMock.mockImplementation(async () =>
    body === undefined ? new Response(null, { status, headers }) : jsonResponse(body, { status, headers }),
  );
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

function renderLogin(url = "/login") {
  return renderRoutes(
    [
      { path: "/login", element: <LoginPage /> },
      { path: "/", element: <p>Home page</p> },
      { path: "/profile", element: <p>Profile page</p> },
      { path: "/forgot-password", element: <p>Forgot page</p> },
      { path: "/register", element: <p>Register page</p> },
      { path: "/help", element: <p>Help page</p> },
    ],
    url,
  ).router;
}

const activeForm = () => screen.getByRole("tabpanel");
const usernameInput = () => within(activeForm()).getByRole("textbox");
const passwordInput = () => within(activeForm()).getByLabelText(/^Password/);
const submit = () => within(activeForm()).getByRole("button", { name: /sign in/i });

async function fillAndSubmit(identifier: string, password: string) {
  const u = userEvent.setup();
  await u.type(usernameInput(), identifier);
  await u.type(passwordInput(), password);
  await u.click(submit());
  return u;
}

describe("LoginPage", () => {
  it("offers Customer and Banker sign-in tabs, Customer first", async () => {
    renderLogin();
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((t) => t.textContent?.trim())).toEqual(["Customer", "Banker"]);
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(within(activeForm()).getByLabelText(/^Customer ID or email/)).toBeInTheDocument();

    await userEvent.setup().click(screen.getByRole("tab", { name: "Banker" }));
    expect(within(activeForm()).getByLabelText(/^Employee ID or email/)).toBeInTheDocument();
    expect(submit()).toHaveTextContent("Sign in as banker");
  });

  it("shows the bank logo and the sample brand panel", () => {
    renderLogin();
    expect(screen.getAllByText(/Lumen/).length).toBeGreaterThan(0);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Banking that explains itself.");
    expect(screen.getByRole("list", { name: "Why Lumen Bank" }).children).toHaveLength(3);
  });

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

  it("posts trimmed customer credentials with cookies and follows a safe internal redirect", async () => {
    respondWith(200, CUSTOMER);
    const router = renderLogin("/login?redirect=%2Fprofile");
    const u = userEvent.setup();

    await u.type(usernameInput(), "  user@example.test ");
    await u.type(passwordInput(), "correct horse battery");
    await u.click(within(activeForm()).getByLabelText("Keep me signed in"));
    await u.click(submit());

    expect(await screen.findByText("Profile page")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/profile");

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("/api/auth/login");
    expect(init?.method).toBe("POST");
    expect(init?.credentials).toBe("include");
    expect(JSON.parse(String(init?.body))).toEqual({
      portal: "customer",
      identifier: "user@example.test",
      password: "correct horse battery",
      remember: true,
    });
  });

  it("sends portal=banker from the Banker tab", async () => {
    respondWith(200, BANKER);
    renderLogin();
    await userEvent.setup().click(screen.getByRole("tab", { name: "Banker" }));
    await fillAndSubmit("staff@example.test", "correct horse battery");

    expect(await screen.findByText("Home page")).toBeInTheDocument();
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toMatchObject({ portal: "banker" });
  });

  it("ignores an external redirect target (open-redirect guard)", async () => {
    respondWith(200, CUSTOMER);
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

  it.each([
    ["Forgot password?", "Forgot page"],
    ["Open an account", "Register page"],
    ["Help", "Help page"],
  ])("link %s goes to its page", async (name, page) => {
    renderLogin();
    await userEvent.setup().click(screen.getAllByRole("link", { name })[0] as HTMLElement);
    expect(await screen.findByText(page)).toBeInTheDocument();
  });
});
