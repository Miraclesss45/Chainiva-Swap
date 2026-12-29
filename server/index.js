// Production server: serves the built SPA from ./dist and the /api routes
// (which hold provider API keys server-side). Run `npm run build` first.

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { handleApi } from "./api.js";

const __dirname = fileURLToPath(new URL(".", import.meta.url));

// Load .env when present (Node >= 20.12 exposes process.loadEnvFile).
try {
  if (typeof process.loadEnvFile === "function") {
    process.loadEnvFile(resolve(__dirname, "../.env"));
  }
} catch (err) {
  if (err?.code !== "ENOENT") {
    console.warn("[server] Could not load .env:", err?.message);
  }
}

const PORT = Number(process.env.PORT) || 8787;
const DIST_DIR = resolve(__dirname, "../dist");

const config = {
  moralisKey: (process.env.MORALIS_API_KEY || "").trim(),
  oneInchKey: (process.env.ONEINCH_API_KEY || "").trim(),
  // Public Alchemy key reused server-side for on-chain ERC-20 metadata
  // when Moralis omits fields or is unavailable.
  alchemyKey: (process.env.VITE_ALCHEMY_KEY || "").trim(),
};

if (!config.moralisKey) {
  console.warn(
    "[server] MORALIS_API_KEY is not set — /api/token will use DexScreener + Base RPC.",
  );
}
if (!config.oneInchKey) {
  console.warn("[server] ONEINCH_API_KEY is not set — swaps will fail.");
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

function setSecurityHeaders(res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Frame-Options", "DENY");
}

async function serveStatic(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.statusCode = 405;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.end("Method Not Allowed");
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(
      new URL(req.url || "/", "http://localhost").pathname,
    );
  } catch {
    res.statusCode = 400;
    res.end("Bad Request");
    return;
  }
  if (pathname === "/") pathname = "/index.html";

  const filePath = resolve(DIST_DIR, "." + pathname);
  if (filePath !== DIST_DIR && !filePath.startsWith(DIST_DIR + sep)) {
    res.statusCode = 403;
    res.end("Forbidden");
    return;
  }

  try {
    const file = await readFile(filePath);
    res.statusCode = 200;
    res.setHeader(
      "Content-Type",
      MIME[extname(filePath).toLowerCase()] || "application/octet-stream",
    );
    res.setHeader(
      "Cache-Control",
      pathname.startsWith("/assets/")
        ? "public, max-age=31536000, immutable"
        : "no-cache",
    );
    res.end(req.method === "HEAD" ? undefined : file);
  } catch {
    // SPA fallback for client-side routes.
    try {
      const html = await readFile(join(DIST_DIR, "index.html"));
      res.statusCode = 200;
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache");
      res.end(req.method === "HEAD" ? undefined : html);
    } catch {
      res.statusCode = 503;
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.end("Frontend build not found. Run `npm run build` first.");
    }
  }
}

const server = createServer(async (req, res) => {
  setSecurityHeaders(res);
  try {
    if (req.url?.startsWith("/api/")) {
      await handleApi(req, res, config);
      return;
    }
    await serveStatic(req, res);
  } catch (err) {
    console.error("[server]", err?.message || err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(JSON.stringify({ code: "UNKNOWN", error: "Internal error." }));
    } else {
      res.end();
    }
  }
});

server.listen(PORT, () => {
  console.log(`[server] Chainiva Swap running at http://localhost:${PORT}`);
});
