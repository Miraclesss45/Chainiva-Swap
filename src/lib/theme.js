// Light ("cream paper") is the default theme; the toggle persists the choice
// in localStorage and mirrors it onto <html class="dark"> plus theme-color.

export const THEME_STORAGE_KEY = "chainiva_theme";

const THEME_COLORS = {
  light: "#F5F0E6",
  dark: "#13110E",
};

/** Returns the saved theme, or "light" when none/invalid is stored. */
export function getInitialTheme() {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "dark" || stored === "light") return stored;
  } catch {
    // Storage unavailable (private mode / blocked cookies).
  }
  return "light";
}

/** Applies the theme class and browser chrome color for the given theme. */
export function applyTheme(theme) {
  const isDark = theme === "dark";
  document.documentElement.classList.toggle("dark", isDark);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", isDark ? THEME_COLORS.dark : THEME_COLORS.light);
  }
}

/** Persists the theme choice (best-effort). */
export function persistTheme(theme) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage unavailable — the theme still applies for this session.
  }
}
