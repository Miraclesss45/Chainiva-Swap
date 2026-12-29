// src/Root.jsx
import { useCallback, useEffect, useState } from "react";
import { ConnectKitProvider } from "connectkit";
import App from "./App.jsx";
import { applyTheme, getInitialTheme, persistTheme } from "./lib/theme";

// ConnectKit modal variables mapped to the app's cream/ink tokens.
const connectKitLightTheme = {
  "--ck-font-family":
    '"Plus Jakarta Sans", ui-sans-serif, system-ui, -apple-system, sans-serif',
  "--ck-border-radius": "12px",
  "--ck-body-background": "#ffffff",
  "--ck-body-background-secondary": "#f8f4eb",
  "--ck-body-background-tertiary": "#f5f0e6",
  "--ck-body-color": "#0b1220",
  "--ck-body-color-muted": "#5b677a",
  "--ck-body-color-muted-hover": "#0b1220",
  "--ck-body-divider": "#e2dacb",
  "--ck-primary-button-background": "#2563eb",
  "--ck-primary-button-hover-background": "#1d4ed8",
  "--ck-primary-button-color": "#ffffff",
  "--ck-secondary-button-background": "#f8f4eb",
  "--ck-secondary-button-hover-background": "#efe9db",
  "--ck-accent-color": "#2563eb",
  "--ck-accent-text-color": "#ffffff",
  "--ck-overlay-background": "rgba(11, 18, 32, 0.45)",
};

// Warm charcoal / parchment palette matching html.dark in index.css.
const connectKitDarkTheme = {
  "--ck-font-family":
    '"Plus Jakarta Sans", ui-sans-serif, system-ui, -apple-system, sans-serif',
  "--ck-border-radius": "12px",
  "--ck-body-background": "#1b1814",
  "--ck-body-background-secondary": "#161310",
  "--ck-body-background-tertiary": "#13110e",
  "--ck-body-color": "#ece4d4",
  "--ck-body-color-muted": "#978d7c",
  "--ck-body-color-muted-hover": "#ece4d4",
  "--ck-body-divider": "#2d2822",
  "--ck-primary-button-background": "#3d6bc9",
  "--ck-primary-button-hover-background": "#4571cc",
  "--ck-primary-button-color": "#ffffff",
  "--ck-secondary-button-background": "#161310",
  "--ck-secondary-button-hover-background": "#2d2822",
  "--ck-accent-color": "#3d6bc9",
  "--ck-accent-text-color": "#ffffff",
  "--ck-overlay-background": "rgba(7, 6, 5, 0.68)",
};

/**
 * Holds the light/dark preference, mirrors it onto <html> (CSS variables in
 * index.css) and hands the matching palette to ConnectKit's modal.
 */
export default function Root() {
  const [theme, setTheme] = useState(getInitialTheme);

  useEffect(() => {
    applyTheme(theme);
    persistTheme(theme);
  }, [theme]);

  const handleToggleTheme = useCallback(() => {
    setTheme((current) => (current === "dark" ? "light" : "dark"));
  }, []);

  return (
    <ConnectKitProvider
      theme={theme === "dark" ? "dark" : "light"}
      customTheme={theme === "dark" ? connectKitDarkTheme : connectKitLightTheme}
      options={{
        hideBalance: false,
        hideNoWalletCTA: false,
        walletConnectName: "WalletConnect",
      }}
    >
      <App theme={theme} onToggleTheme={handleToggleTheme} />
    </ConnectKitProvider>
  );
}
