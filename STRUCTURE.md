# Chainiva Swap — Project Structure

Single-page Base token explorer and swap app. The browser talks only to
same-origin `/api/*` routes; provider API keys stay on the server.

```
Chainiva-Swap/
├── server/
│   ├── api.js               # Shared /api request handlers (proxy + caching)
│   └── index.js             # Production server: dist/ static files + /api
├── src/
│   ├── abis/
│   │   └── ERC20.json       # Minimal ERC-20 ABI (allowance, approve)
│   ├── components/
│   │   ├── swap/            # Swap subcomponents and price-impact helper
│   │   ├── ui/Modal.jsx     # Accessible modal shell + header
│   │   ├── Balance.jsx      # Compact ETH balance chip (standalone)
│   │   ├── ConfigError.jsx  # Missing client env screen
│   │   ├── ErrorBoundary.jsx
│   │   ├── Logo.jsx
│   │   ├── Swap.jsx         # Swap form, quotes, approvals, execution
│   │   ├── TokenInfo.jsx    # Token market data card + loading skeleton
│   │   └── WalletConnect.jsx
│   ├── config/
│   │   ├── chain.js         # Base metadata, 1inch constants, explorer URLs
│   │   ├── constants.js     # Timings, slippage, impact, gas limits
│   │   └── env.js           # Public Vite env parsing and validation
│   ├── hooks/
│   │   ├── useEthPrice.js       # Shared ETH/USD React Query
│   │   ├── useMarketTokens.js   # Curated-token DexScreener snapshot
│   │   ├── useTokenData.js      # Token lookup React Query
│   │   └── useTrendingTokens.js # Paginated trending Base tokens
│   ├── lib/
│   │   ├── clusters.js      # Threshold-based live market cluster definitions
│   │   ├── errors.js        # Error codes, AppError, user-facing copy
│   │   ├── format.js        # Decimal/supply/display formatters and parsers
│   │   ├── oneinch.js       # Quote/swap requests + tx validation
│   │   ├── tokenApi.js      # /api/token, /api/market, /api/trending, /api/eth-price clients
│   │   └── tokenRows.js     # Shared merge of curated + DexScreener + GeckoTerminal rows
│   ├── App.jsx              # Workspace: explorer, swap, token details
│   ├── main.jsx             # Root render, providers, env validation
│   └── index.css            # Tailwind v4 theme tokens and base styles
├── public/favicon.svg
├── index.html               # App shell, fonts, metadata
├── vite.config.js           # React + Tailwind plugins + dev /api middleware
├── eslint.config.js
├── package.json
├── .env.example             # Documented env keys (copy to .env)
└── STRUCTURE.md
```

## Request flow

- `src/lib/tokenApi.js` calls `/api/token?address=…`, `/api/market?addresses=…`,
  `/api/trending?page=…`, and `/api/eth-price`.
- `src/lib/oneinch.js` calls `/api/1inch/swap/v6.0/8453/...`.
- `server/api.js` combines up to three sources for `/api/token`: Moralis
  (metadata/price), DexScreener (pair market data, logo, and price-change
  windows), and Base RPC via `VITE_ALCHEMY_KEY` or the public Base endpoint
  (on-chain `name`, `symbol`, `decimals`, `totalSupply`). If Moralis is
  unavailable or omits fields, the remaining sources still populate the token
  profile; values absent everywhere stay `null` and render as “—”.
- `/api/market` uses DexScreener's multi-token endpoint for the ticker and
  directory, including all price-change intervals and token-specific logos.
- `/api/trending?page=N` (pages 1–5) uses GeckoTerminal's Base trending pools
  so the directory can show additional Base tokens beyond the curated list.
  Curated tokens keep their curated category and verified mark; trending-only
  tokens are labelled `TRENDING` and `Unverified`. They are staged and swapped
  through the same terminal with a fresh 1inch quote.
- The `#/clusters` view computes live market clusters (gainers, losers, deep
  liquidity, fast movers, trending, curated) from the same cached feeds via
  `src/lib/clusters.js` and `src/lib/tokenRows.js` — no extra upstream calls,
  no fabricated values. Snapshots refresh every 30–60s (near real-time, not a
  streaming price feed) with an "Updated Xs ago" label and manual refresh.
- CoinGecko supplies the ETH/USD price; `ONEINCH_API_KEY` is attached only on
  the server for 1inch requests. Responses are cached briefly in memory.
- In development/preview, `vite.config.js` mounts `handleApi` as middleware;
  in production, `server/index.js` serves the same routes alongside `dist/`.

## Swap safety checks

Swap execution in `src/components/Swap.jsx`:

1. Re-checks connection, Base network, amount, and balances.
2. Requests fresh executable calldata from 1inch with a deadline.
3. Validates the returned target is the allowlisted router and that
   `tx.value` matches the ETH being spent (`assertSafeSwapTransaction`).
4. Approves the returned router only when the token allowance is insufficient.
5. Simulates the call with `eth_call` before prompting the wallet.
6. Sends the transaction, waits for the receipt, and records it in local
   swap history.

## Configuration (.env)

Client values (bundled into the browser; only public identifiers):

- `VITE_ALCHEMY_KEY` — Alchemy Base RPC key
- `VITE_WC_PROJECT_ID` — WalletConnect / Reown project id

Server values (never prefix with `VITE_`):

- `MORALIS_API_KEY` — token metadata/market data
- `ONEINCH_API_KEY` — 1inch quotes and swap calldata
- `PORT` — production server port (default `8787`)

Copy `.env.example` to `.env` and fill these in. The app shows a configuration
screen instead of crashing when required client values are missing.

## Scripts

- `npm run dev` — Vite dev server with the `/api` middleware
- `npm run build` — production bundle in `dist/`
- `npm run preview` — serve the build with the `/api` middleware
- `npm run start` — production Node server (`server/index.js`)
- `npm run lint` — ESLint across client and server
