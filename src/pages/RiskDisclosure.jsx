// src/pages/RiskDisclosure.jsx
import { LuArrowRight, LuShieldAlert } from "react-icons/lu";

const SECTIONS = [
  {
    title: "Non-custodial by design",
    body: "Chainiva Swap is an interface, not a custodian or an exchange. Your wallet signs every transaction and keeps custody of your funds and keys at all times. Chainiva cannot move, freeze or recover assets from your wallet.",
  },
  {
    title: "Base only · ETH ↔ token",
    body: "Swaps are limited to Base (chain ID 8453) and trade between native ETH and one ERC-20 token at a time. Token-to-token routes, bridging and fiat on-ramps are not offered. If your wallet is connected to another network, the app asks you to switch to Base before a swap can proceed.",
  },
  {
    title: "Routing, slippage and price impact",
    body: "Quotes and executable calldata come from the 1inch Swap API v6 and are executed against the 1inch AggregationRouterV6 on Base. Prices move between the quote and your confirmation. If the market moves past your slippage tolerance, the transaction can revert and you still pay gas. High price impact warnings are estimates based on spot prices and may not reflect the final execution price.",
  },
  {
    title: "Token approvals",
    body: "ETH is native and needs no approval. The first time you sell an ERC-20 token, your wallet asks you to approve the 1inch router to spend that token. Chainiva requests an unlimited (maximum uint256) allowance so you do not need to approve before every trade. You can review or revoke allowances with your wallet or a third-party approval tool.",
  },
  {
    title: "Token risk and “Verified” status",
    body: "Anyone can deploy an ERC-20 token on Base. “Verified” means a token appears on Chainiva's curated directory; it is not an audit, a honeypot check, or a guarantee of liquidity or value. Unverified tokens get a warning, but every token contract carries risk — always confirm the contract address on BaseScan and do your own research.",
  },
  {
    title: "Data and availability",
    body: "Token metadata and market data come from Moralis, DexScreener and Base RPC, quotes from 1inch, and the ETH/USD reference price from CoinGecko. Data can be delayed, incomplete or temporarily unavailable; the interface shows “—” rather than guessing when a value is missing. Smart contracts, RPC providers and wallets can fail or be congested.",
  },
  {
    title: "Local history and privacy",
    body: "Chainiva Swap has no accounts and no server-side database. Confirmed swaps are listed in Recent Swaps from your browser's localStorage only, and you can clear them at any time. Quotes, rejected transactions and pending swaps are not stored.",
  },
];

/**
 * Honest, product-specific risk disclosure. It documents what the app actually
 * does today (Base-only, 1inch router, unlimited approvals, curated verified
 * list, local history) instead of presenting invented legal policy.
 */
export default function RiskDisclosure() {
  return (
    <div className="animate-fade-up">
      <section className="mb-5">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-accent">
          RISK DISCLOSURE · BASE (8453)
        </p>
        <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          What you are signing.
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Crypto assets are volatile and smart contracts carry risk. These are
          the specifics of how Chainiva Swap works today, written to match the
          product rather than to stand in for legal advice.
        </p>
      </section>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="divide-y divide-line overflow-hidden rounded-xl border border-frame bg-card shadow-card">
          {SECTIONS.map((section) => (
            <section key={section.title} className="px-5 py-5 sm:px-6">
              <h2 className="font-display text-base font-extrabold tracking-tight text-ink">
                {section.title}
              </h2>
              <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">
                {section.body}
              </p>
            </section>
          ))}
        </div>

        <aside className="rounded-xl border border-frame bg-card p-5 shadow-card lg:sticky lg:top-24">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-warning/30 bg-warning-soft text-warning">
            <LuShieldAlert className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-3.5 font-display text-base font-extrabold tracking-tight text-ink">
            Before every swap
          </h2>
          <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-ink-soft">
            <li className="flex gap-2">
              <span aria-hidden="true" className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-brand" />
              Confirm the token contract on BaseScan, not just the ticker.
            </li>
            <li className="flex gap-2">
              <span aria-hidden="true" className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-brand" />
              Read the minimum received and price impact in the review dialog.
            </li>
            <li className="flex gap-2">
              <span aria-hidden="true" className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-brand" />
              Treat an approval request as a separate transaction from the swap.
            </li>
            <li className="flex gap-2">
              <span aria-hidden="true" className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-brand" />
              Never swap more than you can afford to lose.
            </li>
          </ul>
          <a
            href="#/swap"
            className="mt-5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-frame bg-card text-xs font-bold text-ink transition-colors hover:bg-inset"
          >
            Back to Swap Terminal
            <LuArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </aside>
      </div>
    </div>
  );
}
