import { createContext, useContext } from "react";

export type Theme = "dark" | "light";

/** Theme preference only — this key must never hold auth data. Mirrors public/theme-init.js. */
export const THEME_STORAGE_KEY = "theme";

export type ThemeContextValue = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
};

export const ThemeContext = createContext<ThemeContextValue | null>(null);

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside <ThemeProvider>");
  return ctx;
}

/** The class on <html> is the source of truth: theme-init.js has already applied it before React mounts. */
export function readAppliedTheme(): Theme {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

export function applyTheme(theme: Theme): void {
  document.documentElement.classList.toggle("dark", theme === "dark");
  try {
    // eslint-disable-next-line no-restricted-syntax -- UI preference only (not auth data), see THEME_STORAGE_KEY
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage blocked (private mode / policy): theme still applies for this page view.
  }
}
