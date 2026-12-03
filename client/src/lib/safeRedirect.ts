/** Where to go after sign-in when no valid ?redirect= is given. */
export const DEFAULT_AFTER_LOGIN = "/";

/**
 * Open-redirect guard: only same-origin, absolute-path redirects are allowed.
 * Rejects "//evil.com", "/\evil.com", "https://…", "javascript:…", control characters, and auth pages.
 */
export function safeRedirect(target: string | null | undefined, fallback = DEFAULT_AFTER_LOGIN): string {
  if (!target || !target.startsWith("/") || target.startsWith("//") || target.startsWith("/\\"))
    return fallback;
  // eslint-disable-next-line no-control-regex -- deliberately rejecting control characters
  if (/[\u0000-\u001F\u007F]/.test(target)) return fallback;

  try {
    const base = window.location.origin;
    const url = new URL(target, base);
    if (url.origin !== base) return fallback;
    if (url.pathname === "/login" || url.pathname === "/register") return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
