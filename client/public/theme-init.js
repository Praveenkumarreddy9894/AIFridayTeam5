// Runs before first paint (blocking, external: CSP-safe, no 'unsafe-inline') to avoid a theme flash.
// Must stay in sync with THEME_STORAGE_KEY / resolveInitialTheme in src/lib/theme.ts.
(function () {
  var theme = "dark";
  try {
    var stored = window.localStorage.getItem("theme");
    if (stored === "dark" || stored === "light") theme = stored;
    else if (window.matchMedia("(prefers-color-scheme: light)").matches) theme = "light";
  } catch {
    /* storage blocked: keep dark default */
  }
  document.documentElement.classList.toggle("dark", theme === "dark");
})();
