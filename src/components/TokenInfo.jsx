// src/components/TokenInfo.jsx
import { useEffect, useRef, useState } from "react";
import { useAccount, useWalletClient } from "wagmi";
import { base } from "wagmi/chains";
import {
  LuArrowDown,
  LuCheck,
  LuChartLine,
  LuCopy,
  LuExternalLink,
  LuInfo,
  LuShieldCheck,
  LuTriangleAlert,
  LuWallet,
} from "react-icons/lu";
import TokenAvatar from "./TokenAvatar";
import { CHAIN, explorer } from "../config/chain";
import { getListedToken } from "../config/tokens";
import {
  formatCompactCount,
  formatCompactUsd,
  formatPercentChange,
  formatUsdPrice,
  getChangeTextClass,
} from "../lib/format";

/** Loading skeleton mirroring the identity card, change cells and stat grid. */
export function TokenInfoSkeleton() {
  return (
    <div
      className="animate-pulse space-y-3"
      role="status"
      aria-label="Loading token data"
    >
      <div className="rounded-xl border border-frame bg-card p-5 shadow-card">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-14 w-14 rounded-full bg-line" />
            <div className="space-y-2">
              <div className="h-4 w-32 rounded bg-line" />
              <div className="h-3 w-20 rounded bg-inset" />
            </div>
          </div>
          <div className="space-y-2">
            <div className="ml-auto h-6 w-24 rounded bg-line" />
            <div className="ml-auto h-3 w-16 rounded bg-inset" />
          </div>
        </div>
        <div className="mt-4 h-10 rounded-lg bg-inset" />
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-[58px] rounded-lg border border-line bg-card"
          />
        ))}
      </div>

      <div className="rounded-xl border border-frame bg-card p-5 shadow-card">
        <div className="h-3 w-24 rounded bg-line" />
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-16 rounded-lg bg-inset" />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Small labeled cell used by the stat and price-change grids. */
function StatCell({ label, value, valueClassName = "text-ink" }) {
  return (
    <div className="rounded-lg border border-line bg-inset px-3.5 py-3">
      <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
        {label}
      </p>
      <p
        className={`mt-1.5 truncate font-mono text-sm font-semibold tabular-nums ${valueClassName}`}
      >
        {value}
      </p>
    </div>
  );
}

/**
 * Market data card for the currently looked-up token: identity + price with
 * curated verification status, 5m/1h/6h/24h changes, supply/liquidity stats,
 * and shortcuts to BaseScan, DexScreener, and the wallet's explicit
 * "watch asset" prompt.
 *
 * Missing values (e.g. change intervals when only the DexScreener fallback is
 * available) render as "—" instead of a fabricated zero.
 */
export default function TokenInfo({ token }) {
  const [isAddressCopied, setIsAddressCopied] = useState(false);
  const [isTokenAdded, setIsTokenAdded] = useState(false);
  const copyResetTimerRef = useRef(null);

  const { isConnected, chain } = useAccount();
  const { data: walletClient } = useWalletClient({ chainId: base.id });

  // Clear the copy-state timer if the card unmounts before it fires.
  useEffect(() => () => clearTimeout(copyResetTimerRef.current), []);

  if (!token) return null;

  const listedToken = getListedToken(token.address);
  const isVerified = Boolean(listedToken?.verified);
  const logoUrl = token.logo || token.dexLogo || null;
  const canAddTokenToWallet =
    isConnected && chain?.id === base.id && Boolean(walletClient);

  /** Copies the token contract address and briefly shows the checkmark. */
  const copyContractAddress = async () => {
    try {
      await navigator.clipboard.writeText(token.address);
      setIsAddressCopied(true);
      clearTimeout(copyResetTimerRef.current);
      copyResetTimerRef.current = setTimeout(
        () => setIsAddressCopied(false),
        2000,
      );
    } catch {
      // Clipboard unavailable — users can still copy the address manually.
    }
  };

  /** Asks the connected wallet to track this token via EIP-747 watchAsset. */
  const addTokenToWallet = async () => {
    if (!canAddTokenToWallet) return;
    try {
      await walletClient.watchAsset({
        type: "ERC20",
        options: {
          address: token.address,
          symbol: (token.symbol || "TOKEN").slice(0, 11),
          decimals: token.decimals ?? 18,
          image: logoUrl ?? undefined,
        },
      });
      setIsTokenAdded(true);
    } catch {
      // User declined the prompt or the wallet does not support watchAsset.
    }
  };

  /** Moves focus down to the stacked swap card for the current token. */
  const scrollToSwapCard = () => {
    const target = document.getElementById("swap-card");
    if (!target) return;
    const reduceMotion = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    target.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    });
  };

  const priceChanges = [
    { label: "5M", value: token.change5m },
    { label: "1H", value: token.change1h },
    { label: "6H", value: token.change6h },
    { label: "24H", value: token.change24h },
  ];

  const marketStats = [
    { label: "Market cap", value: formatCompactUsd(token.marketCap) },
    { label: "FDV", value: formatCompactUsd(token.fdv) },
    { label: "Liquidity", value: formatCompactUsd(token.liquidityUsd) },
    { label: "Total supply", value: formatCompactCount(token.totalSupply) },
  ];

  return (
    <div className="animate-fade-up space-y-3">
      {/* Identity card: logo, name/symbol, verification, price, contract */}
      <div className="rounded-xl border border-frame bg-card p-5 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <TokenAvatar
              symbol={token.symbol}
              logoUrl={logoUrl}
              tint={listedToken?.tint}
              className="h-14 w-14"
              textClassName="text-lg"
            />

            <div className="min-w-0">
              <h2 className="truncate font-display text-xl font-extrabold tracking-tight text-ink">
                {token.name}
              </h2>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-sm font-semibold text-accent">
                  {token.symbol}
                </span>
                <span className="rounded border border-line bg-inset px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-muted">
                  Base
                </span>
                {isVerified ? (
                  <span
                    title="On Chainiva's curated list — not an audit"
                    className="inline-flex items-center gap-1 rounded border border-positive/25 bg-positive-soft px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-positive"
                  >
                    <LuShieldCheck className="h-3 w-3" aria-hidden="true" />
                    Verified
                  </span>
                ) : (
                  <span
                    title="Not on Chainiva's curated list"
                    className="inline-flex items-center gap-1 rounded border border-warning/30 bg-warning-soft px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-warning"
                  >
                    <LuTriangleAlert className="h-3 w-3" aria-hidden="true" />
                    Unverified
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="text-right">
            <div className="font-mono text-2xl font-bold tracking-tight text-ink tabular-nums sm:text-3xl">
              {formatUsdPrice(token.priceUsd)}
            </div>
            <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              Current price
            </p>
          </div>
        </div>

        {/* Contract address with copy and explorer actions */}
        <div className="mt-4 flex items-center gap-2 rounded-lg border border-line bg-inset px-3 py-2">
          <span className="hidden shrink-0 font-mono text-[10px] uppercase tracking-wider text-muted xs:inline">
            Contract
          </span>
          <span
            className="min-w-0 flex-1 truncate font-mono text-xs text-ink-soft"
            title={token.address}
          >
            {token.address}
          </span>
          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={copyContractAddress}
              aria-label={
                isAddressCopied ? "Address copied" : "Copy contract address"
              }
              title={isAddressCopied ? "Copied" : "Copy address"}
              className="flex h-8 w-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-card hover:text-ink"
            >
              {isAddressCopied ? (
                <LuCheck
                  className="h-4 w-4 text-positive"
                  aria-hidden="true"
                />
              ) : (
                <LuCopy className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <a
              href={explorer.token(token.address)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="View contract on BaseScan"
              title="View on BaseScan"
              className="flex h-8 w-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-card hover:text-ink"
            >
              <LuExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </div>
        <span className="sr-only" role="status" aria-live="polite">
          {isAddressCopied ? "Contract address copied to clipboard" : ""}
        </span>
      </div>

      {/* Price change percentages across four lookback windows */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {priceChanges.map(({ label, value }) => (
          <StatCell
            key={label}
            label={label}
            value={formatPercentChange(value)}
            valueClassName={getChangeTextClass(value)}
          />
        ))}
      </div>

      {/* Market stats */}
      <div className="rounded-xl border border-frame bg-card p-5 shadow-card">
        <h3 className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-accent">
          MARKET DATA
        </h3>
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {marketStats.map((stat) => (
            <StatCell
              key={stat.label}
              label={stat.label}
              value={stat.value}
            />
          ))}
        </div>
      </div>

      {/* External links and explicit wallet watch-asset action */}
      <div className="grid grid-cols-3 gap-2.5">
        <a
          href={explorer.token(token.address)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 rounded-lg border border-frame bg-card px-3 py-3 text-xs font-bold text-ink shadow-card transition-colors hover:bg-inset"
        >
          <LuExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">BaseScan</span>
        </a>
        <a
          href={`https://dexscreener.com/${CHAIN.name.toLowerCase()}/${token.address}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 rounded-lg border border-frame bg-card px-3 py-3 text-xs font-bold text-ink shadow-card transition-colors hover:bg-inset"
        >
          <LuChartLine className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">Chart</span>
        </a>
        <button
          type="button"
          onClick={addTokenToWallet}
          disabled={!canAddTokenToWallet || isTokenAdded}
          title={
            isTokenAdded
              ? "Token added to wallet"
              : canAddTokenToWallet
                ? "Add token to wallet"
                : "Connect a wallet on Base to add this token"
          }
          className="flex items-center justify-center gap-2 rounded-lg border border-frame bg-card px-3 py-3 text-xs font-bold text-ink shadow-card transition-colors hover:bg-inset disabled:cursor-not-allowed disabled:border-line disabled:text-muted/70 disabled:shadow-none"
        >
          {isTokenAdded ? (
            <LuCheck
              className="h-3.5 w-3.5 shrink-0 text-positive"
              aria-hidden="true"
            />
          ) : (
            <LuWallet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          )}
          <span className="truncate">
            {isTokenAdded ? "Added" : "Add token"}
          </span>
        </button>
      </div>

      {/* Verification / data-source disclaimer */}
      <div className="flex items-start gap-2.5 rounded-lg border border-line bg-inset px-4 py-3">
        <LuInfo
          className="mt-0.5 h-4 w-4 shrink-0 text-muted"
          aria-hidden="true"
        />
        <p className="text-[11px] leading-relaxed text-muted">
          Market data from Moralis and DexScreener and may lag on-chain prices.
          “Verified” means the token is on Chainiva&apos;s curated directory —
          not an audit or a safety guarantee. Always verify the contract address
          before trading.
        </p>
      </div>
    </div>
  );
}
