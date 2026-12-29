import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { handleApi } from "./server/api.js";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const apiConfig = {
    moralisKey: (env.MORALIS_API_KEY || "").trim(),
    oneInchKey: (env.ONEINCH_API_KEY || "").trim(),
    // Public Alchemy key reused server-side for on-chain ERC-20 metadata
    // when Moralis omits fields or is unavailable.
    alchemyKey: (env.VITE_ALCHEMY_KEY || "").trim(),
  };

  if (!apiConfig.moralisKey) {
    console.warn(
      "[vite] MORALIS_API_KEY is not set — /api/token will use DexScreener + Base RPC.",
    );
  }
  if (!apiConfig.oneInchKey) {
    console.warn("[vite] ONEINCH_API_KEY is not set — /api/1inch will fail.");
  }

  // Same-origin /api middleware in dev and preview so the browser never talks
  // to Moralis/1inch directly and never sees their keys.
  const attachApi = (server) => {
    server.middlewares.use((req, res, next) => {
      if (!req.url?.startsWith("/api/")) return next();
      handleApi(req, res, apiConfig).catch((err) => {
        console.error("[api middleware]", err?.message || err);
        if (!res.headersSent) {
          res.statusCode = 500;
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.end(JSON.stringify({ code: "UNKNOWN", error: "Internal error." }));
        } else {
          res.end();
        }
      });
    });
  };

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: "chainiva-api",
        configureServer: attachApi,
        configurePreviewServer: attachApi,
      },
    ],
  };
});
