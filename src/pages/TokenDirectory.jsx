// src/pages/TokenDirectory.jsx
import { useMemo, useState } from "react";
import {
  LuArrowUpRight,
  LuRefreshCw,
  LuSearch,
  LuShieldCheck,
  LuTriangleAlert,
  LuX,
} from "react-icons/lu";
import TokenAvatar from "../components/TokenAvatar";
import InlineNotice from "../components/swap/InlineNotice";
import {
  DEFAULT_STAGED_SYMBOL,
  DIRECTORY_CATEGORIES,
  LISTED_TOKENS,
} from "../config/tokens";
import { buildBaseTokenRows } from "../lib/tokenRows";
import {
  formatCompactUsd,
  formatPercentChange,
  formatTokenAmount,
  formatUsdPrice,
  getChangeTextClass,
} from "../lib/format";

const DEFAULT_STAGED_ADDRESS =
  LISTED_TOKENS.find((token) => token.symbol === DEFAULT_STAGED_SYMBOL)
    ?.address ?? LISTED_TOKENS[0]?.address;

function VerifiedMark() {
  return (
    <span
      title="On Chainiva's curated list — not an audit"
      className="inline-flex items-center gap-1 rounded border border-positive/25 bg-positive-soft px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-positive"
    >
      <LuShieldCheck className="h-3 w-3" aria-hidden="true" />
      Verified
    </span>
  );
}

function UnverifiedMark() {
  return (
    <span
      title="Not on Chainiva's curated list"
      className="inline-flex items-center gap-1 rounded border border-warning/30 bg-warning-soft px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-warning"
    >
      <LuTriangleAlert className="h-3 w-3" aria-hidden="true" />
      Unverified
    </span>
  );
}

/** Small pulsing bar shown in a market cell while live data is loading. */
function LoadingValue() {
  return (
    <span
      aria-hidden="true"
      className="inline-block h-3.5 w-14 animate-pulse rounded bg-line align-middle"
    />
  );
}

/**
 * Token Directory: an editorial table of curated and trending Base tokens with
 * live market data (DexScreener via /api/market, GeckoTerminal via
 * /api/trending), search, category filters, a verified-only toggle, and a
 * staged-swap preview card that hands the token to the terminal.
 */
export default function TokenDirectory({
  marketTokens,
  trendingTokens,
  isMarketLoading,
  isMarketError,
  trendingError,
  onRetryMarket,
  onLoadMoreTrending,
  hasMoreTrending,
  isLoadingMoreTrending,
  onRetryTrending,
  onSwapToken,
  ethPriceUsd,
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("ALL");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [stagedAddress, setStagedAddress] = useState(DEFAULT_STAGED_ADDRESS);

  const rows = useMemo(
    () => buildBaseTokenRows(marketTokens, trendingTokens),
    [marketTokens, trendingTokens],
  );

  const filteredRows = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (verifiedOnly && !row.verified) return false;
      if (category !== "ALL" && row.category !== category) return false;
      if (!normalizedQuery) return true;
      return (
        row.symbol.toLowerCase().includes(normalizedQuery) ||
        row.name.toLowerCase().includes(normalizedQuery) ||
        row.address.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [rows, query, category, verifiedOnly]);

  const stagedToken =
    rows.find((row) => row.address === stagedAddress) ?? rows[0];

  const hasActiveFilters =
    query.trim() !== "" || category !== "ALL" || verifiedOnly;

  const resetFilters = () => {
    setQuery("");
    setCategory("ALL");
    setVerifiedOnly(false);
  };

  const indicativeTokenAmount =
    ethPriceUsd && stagedToken.priceUsd
      ? ethPriceUsd / stagedToken.priceUsd
      : null;

  return (
    <div className="animate-fade-up">
      {/* Intro band */}
      <section className="mb-5">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-accent">
          TOKEN DIRECTORY · BASE (8453)
        </p>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              Base tokens, one table.
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Live price, 24h move, liquidity and market cap for curated and
              trending Base tokens. Stage a token to preview it, then swap ETH ↔
              token in the terminal.
            </p>
          </div>
          <span className="shrink-0 font-mono text-[11px] text-muted">
            {filteredRows.length} of {rows.length} tokens
          </span>
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-3">
          {/* Search + filters toolbar */}
          <div className="rounded-xl border border-frame bg-card p-3 shadow-card sm:p-4">
            <div className="flex flex-col gap-3">
              <div className="relative">
                <label htmlFor="directory-search" className="sr-only">
                  Search tokens by symbol, name, or address
                </label>
                <LuSearch
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                />
                <input
                  id="directory-search"
                  type="text"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search by symbol, name, or 0x address"
                  autoComplete="off"
                  spellCheck="false"
                  className="h-10 w-full rounded-lg border border-line bg-inset pl-10 pr-10 text-sm text-ink placeholder-muted/70 transition-colors focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted transition-colors hover:bg-line/50 hover:text-ink"
                  >
                    <LuX className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div
                  role="group"
                  aria-label="Filter by category"
                  className="flex flex-wrap gap-1.5"
                >
                  {DIRECTORY_CATEGORIES.map((item) => {
                    const isActive = category === item;
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setCategory(item)}
                        aria-pressed={isActive}
                        className={`rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-semibold transition-colors ${
                          isActive
                            ? "border-frame bg-ink text-on-ink"
                            : "border-line bg-card text-ink-soft hover:border-frame hover:text-ink"
                        }`}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink-soft select-none">
                  <input
                    type="checkbox"
                    checked={verifiedOnly}
                    onChange={(event) => setVerifiedOnly(event.target.checked)}
                    className="h-4 w-4 accent-brand"
                  />
                  Verified only
                </label>
              </div>
            </div>
          </div>

          {isMarketError && !marketTokens && (
            <InlineNotice variant="warn">
              <span className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  Live market data is unavailable right now. Prices are shown
                  as “—” instead of stale values.
                </span>
                {onRetryMarket && (
                  <button
                    type="button"
                    onClick={onRetryMarket}
                    className="shrink-0 rounded-md border border-warning/40 bg-card px-2.5 py-1 text-[11px] font-bold text-warning transition-colors hover:bg-inset"
                  >
                    Retry
                  </button>
                )}
              </span>
            </InlineNotice>
          )}

          {filteredRows.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-card px-6 py-12 text-center">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-inset text-muted">
                <LuSearch className="h-4 w-4" aria-hidden="true" />
              </div>
              <p className="font-display text-sm font-bold text-ink">
                No tokens match these filters
              </p>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-muted">
                Try a different symbol, name or address, or clear the category
                and verification filters.
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-4 rounded-lg border border-frame bg-card px-3.5 py-2 text-xs font-bold text-ink transition-colors hover:bg-inset"
                >
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Desktop / tablet table */}
              <div className="hidden overflow-hidden rounded-xl border border-frame bg-card shadow-card md:block">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[700px] border-collapse text-left">
                    <caption className="sr-only">
                      Curated and trending Base tokens with live price, 24h
                      change, liquidity and market cap
                    </caption>
                    <thead>
                      <tr className="border-b border-line bg-inset/70">
                        <th
                          scope="col"
                          className="px-5 py-3 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-muted"
                        >
                          Token / Category
                        </th>
                        <th
                          scope="col"
                          className="px-3 py-3 text-right font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-muted"
                        >
                          Price
                        </th>
                        <th
                          scope="col"
                          className="px-3 py-3 text-right font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-muted"
                        >
                          24h
                        </th>
                        <th
                          scope="col"
                          className="px-3 py-3 text-right font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-muted"
                        >
                          Liquidity
                        </th>
                        <th
                          scope="col"
                          className="px-3 py-3 text-right font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-muted"
                        >
                          Mcap
                        </th>
                        <th
                          scope="col"
                          className="px-5 py-3 text-right font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-muted"
                        >
                          Action
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {filteredRows.map((row) => {
                        const isStaged = row.address === stagedToken.address;
                        const showSkeleton =
                          isMarketLoading && row.priceUsd === null;
                        return (
                          <tr
                            key={row.address}
                            className={`transition-colors ${
                              isStaged
                                ? "bg-brand/[0.05]"
                                : "hover:bg-inset/60"
                            }`}
                          >
                            <th scope="row" className="px-5 py-3.5 font-normal">
                              <div className="flex items-center gap-3">
                                <TokenAvatar
                                  symbol={row.symbol}
                                  logoUrl={row.logo}
                                  tint={row.tint}
                                  className="h-8 w-8"
                                />
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="font-display text-sm font-bold text-ink">
                                      {row.symbol}
                                    </span>
                                    <span className="rounded border border-line bg-inset px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-muted">
                                      {row.category}
                                    </span>
                                    {row.verified ? (
                                      <VerifiedMark />
                                    ) : (
                                      <UnverifiedMark />
                                    )}
                                  </div>
                                  <p className="mt-0.5 truncate text-xs text-muted">
                                    {row.name}
                                  </p>
                                </div>
                              </div>
                            </th>
                            <td className="px-3 py-3.5 text-right font-mono text-xs font-semibold tabular-nums text-ink">
                              {showSkeleton ? (
                                <LoadingValue />
                              ) : (
                                formatUsdPrice(row.priceUsd)
                              )}
                            </td>
                            <td
                              className={`px-3 py-3.5 text-right font-mono text-xs font-semibold tabular-nums ${
                                showSkeleton
                                  ? ""
                                  : getChangeTextClass(row.change24h)
                              }`}
                            >
                              {showSkeleton ? (
                                <LoadingValue />
                              ) : (
                                formatPercentChange(row.change24h)
                              )}
                            </td>
                            <td className="px-3 py-3.5 text-right font-mono text-xs tabular-nums text-ink-soft">
                              {showSkeleton ? (
                                <LoadingValue />
                              ) : (
                                formatCompactUsd(row.liquidityUsd)
                              )}
                            </td>
                            <td className="px-3 py-3.5 text-right font-mono text-xs tabular-nums text-ink-soft">
                              {showSkeleton ? (
                                <LoadingValue />
                              ) : (
                                formatCompactUsd(row.marketCap)
                              )}
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <button
                                type="button"
                                onClick={() => setStagedAddress(row.address)}
                                aria-pressed={isStaged}
                                aria-label={
                                  isStaged
                                    ? `${row.symbol} is staged for swap preview`
                                    : `Stage ${row.symbol} for swap preview`
                                }
                                className={`inline-flex h-8 min-w-[74px] items-center justify-center rounded-lg border px-3 text-xs font-bold transition-colors ${
                                  isStaged
                                    ? "border-frame bg-ink text-on-ink"
                                    : "border-line bg-card text-ink hover:border-frame hover:bg-inset"
                                }`}
                              >
                                {isStaged ? "Staged" : "Stage"}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Mobile card list */}
              <ul className="space-y-2.5 md:hidden">
                {filteredRows.map((row) => {
                  const isStaged = row.address === stagedToken.address;
                  const showSkeleton =
                    isMarketLoading && row.priceUsd === null;
                  return (
                    <li
                      key={row.address}
                      className={`rounded-xl border bg-card p-4 shadow-card ${
                        isStaged ? "border-brand" : "border-line"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <TokenAvatar
                            symbol={row.symbol}
                            logoUrl={row.logo}
                            tint={row.tint}
                            className="h-9 w-9"
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-display text-sm font-bold text-ink">
                                {row.symbol}
                              </span>
                              <span className="rounded border border-line bg-inset px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-muted">
                                {row.category}
                              </span>
                            </div>
                            <p className="mt-0.5 truncate text-xs text-muted">
                              {row.name}
                            </p>
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="font-mono text-xs font-bold tabular-nums text-ink">
                            {showSkeleton ? (
                              <LoadingValue />
                            ) : (
                              formatUsdPrice(row.priceUsd)
                            )}
                          </p>
                          <p
                            className={`mt-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                              showSkeleton
                                ? ""
                                : getChangeTextClass(row.change24h)
                            }`}
                          >
                            {showSkeleton ? (
                              <LoadingValue />
                            ) : (
                              formatPercentChange(row.change24h)
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
                        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] text-muted">
                          <span>
                            LIQ{" "}
                            <span className="font-semibold text-ink-soft">
                              {showSkeleton
                                ? "…"
                                : formatCompactUsd(row.liquidityUsd)}
                            </span>
                          </span>
                          <span>
                            MCAP{" "}
                            <span className="font-semibold text-ink-soft">
                              {showSkeleton
                                ? "…"
                                : formatCompactUsd(row.marketCap)}
                            </span>
                          </span>
                          {row.verified ? (
                            <VerifiedMark />
                          ) : (
                            <UnverifiedMark />
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setStagedAddress(row.address)}
                          aria-pressed={isStaged}
                          aria-label={
                            isStaged
                              ? `${row.symbol} is staged for swap preview`
                              : `Stage ${row.symbol} for swap preview`
                          }
                          className={`inline-flex h-8 shrink-0 items-center justify-center rounded-lg border px-3 text-xs font-bold transition-colors ${
                            isStaged
                              ? "border-frame bg-ink text-on-ink"
                              : "border-line bg-card text-ink hover:border-frame"
                          }`}
                        >
                          {isStaged ? "Staged" : "Stage"}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          <div className="flex flex-col items-center gap-2 py-1 text-center">
            {hasMoreTrending && (
              <button
                type="button"
                onClick={onLoadMoreTrending}
                disabled={isLoadingMoreTrending}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-frame bg-card px-4 text-xs font-bold text-ink transition-colors hover:bg-inset disabled:cursor-wait disabled:opacity-60"
              >
                {isLoadingMoreTrending
                  ? "Loading more Base tokens…"
                  : "Load more Base tokens"}
              </button>
            )}
            {trendingError && (
              <button
                type="button"
                onClick={onRetryTrending}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-warning transition-colors hover:underline"
              >
                <LuRefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                {trendingError.code === "RATE_LIMIT"
                  ? "Trending feed rate limited — wait a moment and retry"
                  : "Trending feed unavailable — retry"}
              </button>
            )}
            {!hasMoreTrending && !trendingError && trendingTokens.length > 0 && (
              <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                End of trending Base feed
              </p>
            )}
          </div>
        </div>

        {/* Staged swap preview card */}
        <aside className="min-w-0 xl:sticky xl:top-24 xl:self-start">
          <div className="mx-auto w-full max-w-md xl:mx-0 xl:max-w-none">
          <section
            aria-labelledby="staged-swap-title"
            className="rounded-xl border border-frame bg-card p-5 shadow-card"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-accent">
                STAGED SWAP
              </span>
              <span className="rounded border border-line bg-inset px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wider text-muted">
                BASE · 8453
              </span>
            </div>

            <div className="mt-4 flex items-center gap-3">
              <TokenAvatar
                symbol={stagedToken.symbol}
                logoUrl={stagedToken.logo}
                tint={stagedToken.tint}
                className="h-11 w-11"
                textClassName="text-sm"
              />
              <div className="min-w-0">
                <h2
                  id="staged-swap-title"
                  className="truncate font-display text-lg font-extrabold tracking-tight text-ink"
                >
                  {stagedToken.name}
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-[11px] font-semibold text-muted">
                    {stagedToken.symbol} · {stagedToken.category}
                  </span>
                  {stagedToken.verified ? (
                    <VerifiedMark />
                  ) : (
                    <UnverifiedMark />
                  )}
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-end justify-between gap-3 border-b border-line pb-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                  Price
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tracking-tight text-ink tabular-nums">
                  {formatUsdPrice(stagedToken.priceUsd)}
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                  24H
                </p>
                <p
                  className={`mt-1 font-mono text-sm font-semibold tabular-nums ${getChangeTextClass(stagedToken.change24h)}`}
                >
                  {formatPercentChange(stagedToken.change24h)}
                </p>
              </div>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-2.5">
              <div className="rounded-lg border border-line bg-inset px-3.5 py-3">
                <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                  Liquidity
                </dt>
                <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-ink">
                  {formatCompactUsd(stagedToken.liquidityUsd)}
                </dd>
              </div>
              <div className="rounded-lg border border-line bg-inset px-3.5 py-3">
                <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                  Market cap
                </dt>
                <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-ink">
                  {formatCompactUsd(stagedToken.marketCap)}
                </dd>
              </div>
            </dl>

            <div className="mt-4 rounded-lg border border-line bg-inset px-3.5 py-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-muted">1 ETH ≈</span>
                <span className="font-mono text-sm font-bold tabular-nums text-ink">
                  {indicativeTokenAmount !== null
                    ? `${formatTokenAmount(indicativeTokenAmount)} ${stagedToken.symbol}`
                    : `— ${stagedToken.symbol}`}
                </span>
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
                Indicative spot conversion from live prices. The final amount
                comes from a 1inch quote in the terminal.
              </p>
            </div>

            {!stagedToken.verified && (
              <div className="mt-3 flex items-start gap-2.5 rounded-lg border border-warning/30 bg-warning-soft px-3.5 py-2.5 text-xs leading-relaxed text-warning">
                <LuTriangleAlert
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <p>
                  {stagedToken.symbol} is not on Chainiva&apos;s curated list.
                  Confirm the contract on BaseScan before swapping.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => onSwapToken(stagedToken.address)}
              className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-brand text-sm font-bold text-white transition-colors hover:bg-brand-strong active:scale-[0.99]"
            >
              Swap {stagedToken.symbol} in the terminal
              <LuArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <p className="mt-3 text-center text-[11px] leading-relaxed text-muted">
              ETH ↔ {stagedToken.symbol} on Base. Buy or sell in the terminal.
            </p>
          </section>

          <p className="mt-3 px-1 text-[11px] leading-relaxed text-muted">
            “Verified” means the token is on Chainiva&apos;s curated directory —
            it is not an audit or a safety guarantee. Prices and liquidity come
            from DexScreener and GeckoTerminal and may lag.
          </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
