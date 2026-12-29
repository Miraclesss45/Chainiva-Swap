// src/main.jsx
import React from "react";
import ReactDOM from "react-dom/client";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import ConfigError from "./components/ConfigError.jsx";
import Root from "./Root.jsx";
import { clientEnv, getMissingClientEnv } from "./config/env";
import { applyTheme, getInitialTheme } from "./lib/theme";
import "./index.css";

import { WagmiProvider, createConfig, http } from "wagmi";
import { base } from "wagmi/chains";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getDefaultConfig } from "connectkit";

// Shared React Query cache for token lookups, ETH price, quotes, and balances.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

// Apply the saved theme before first paint to avoid a light/dark flash.
applyTheme(getInitialTheme());

const reactRoot = ReactDOM.createRoot(document.getElementById("root"));
const missingEnvVariables = getMissingClientEnv();

if (missingEnvVariables.length > 0) {
  // Render setup instructions instead of a broken app when required public
  // configuration (RPC key / WalletConnect project id) is absent.
  reactRoot.render(
    <React.StrictMode>
      <ConfigError missingVariables={missingEnvVariables} />
    </React.StrictMode>,
  );
} else {
  const wagmiConfig = createConfig(
    getDefaultConfig({
      chains: [base],
      transports: {
        [base.id]: http(
          `https://base-mainnet.g.alchemy.com/v2/${clientEnv.alchemyKey}`,
        ),
      },
      walletConnectProjectId: clientEnv.walletConnectProjectId,
      appName: "Chainiva Swap",
      appDescription: "Look up Base tokens and swap from your wallet",
      appUrl: window.location.origin,
    }),
  );

  // Nesting order (outermost first):
  // ErrorBoundary -> WagmiProvider -> QueryClientProvider -> Root (ConnectKitProvider + App)
  reactRoot.render(
    <React.StrictMode>
      <ErrorBoundary>
        <WagmiProvider config={wagmiConfig}>
          <QueryClientProvider client={queryClient}>
            <Root />
          </QueryClientProvider>
        </WagmiProvider>
      </ErrorBoundary>
    </React.StrictMode>,
  );
}
