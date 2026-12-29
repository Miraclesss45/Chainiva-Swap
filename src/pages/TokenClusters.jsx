// src/pages/TokenClusters.jsx
import { useEffect, useMemo, useState } from "react";
import {
  LuArrowUpRight,
  LuClock,
  LuRefreshCw,
  LuShieldCheck,
  LuTriangleAlert,
} from "react-icons/lu";
import TokenAvatar from "../components/TokenAvatar";
import InlineNotice from "../components/swap/InlineNotice";
import { buildTokenClusters } from "../lib/clusters";
import { buildBaseTokenRows } from "../lib/tokenRows";

const VISIBLE_TOKENS = 5;

/** Human-readable age of the live snapshot, ticking every 10 seconds. */
function useSnapshotAge(dataUpdatedAt) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!dataUpdatedAt) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 10_000);
    return () => clearInterval(timer);
  }, [dataUpdatedAt]);

  if (!dataUpdatedAt) return null;
  const seconds = Math.max(0, Math.floor((now - dataUpdatedAt) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s ago`;
}

function ClusterSkeleton() {
  return (
    <div className="rounded-xl border border-frame bg-card p-5 shadow-card">
      <div className="h-4 w-32 animate-pulse rounded bg-line" />
      <div className="mt-2 h-3 w-48 animate-pulse rounded bg-line/70" />
      <div className="mt-5 space-y-3">
        {[0, 1, 2, 3].map((item) => (
          <div
            key={item}
            className="flex items-center justify-between gap-3 border-b border-line pb-3 last:border-0 last:pb-0"
          >
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 animate-pulse rounded-full bg-line" />
              <div className="h-3.5 w-20 animate-pulse rounded bg-line" />
            </div>
            <div className="h-3.5 w-14 animate-pulse rounded bg-line/70" />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Live Market Clusters: threshold-based groups computed from the same
 * DexScreener + GeckoTerminal snapshots as the directory. Refreshes every
 * 30–60s (near real-time, not a streaming price feed) and never invents data.
 */
export default function TokenClusters({
  marketTokens,
  trendingTokens,
  isLoading,
  isFetching,
  isError,
  onRetry,
  onSwapToken,
  dataUpdatedAt,
}) {
  const [expanded, setExpanded] = useState({});
  const snapshotAge = useSnapshotAge(dataUpdatedAt);

  const rows = useMemo(
    () => buildBaseTokenRows(marketTokens, trendingTokens),
    [marketTokens, trendingTokens],
  );
  const clusters = useMemo(() => buildTokenClusters(rows), [rows]);

  const toggleExpanded = (id) =>
    setExpanded((current) => ({ ...current, [id]: !current[id] }));

  return (
    <div className="animate-fade-up">
      <section className="mb-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-accent">
              LIVE MARKET CLUSTERS · BASE (8453)
            </p>
            <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              Base tokens, grouped by what they&apos;re doing.
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Gainers, losers, deep liquidity and short-term movers, computed
              from live DexScreener and GeckoTerminal snapshots. Click any token
              to open it in the swap terminal.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-card px-2.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
              <LuClock className="h-3.5 w-3.5" aria-hidden="true" />
              {isFetching && snapshotAge
                ? "Refreshing…"
                : snapshotAge
                  ? `Updated ${snapshotAge}`
                  : "Loading"}
            </span>
            <button
              type="button"
              onClick={onRetry}
              disabled={isFetching}
              aria-label="Refresh live market data"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-frame bg-card px-3 text-xs font-bold text-ink transition-colors hover:bg-inset disabled:cursor-wait disabled:opacity-60"
            >
              <LuRefreshCw
                className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              Refresh
            </button>
          </div>
        </div>
      </section>

      {isError && !marketTokens && trendingTokens.length === 0 && (
        <div className="mb-4">
          <InlineNotice variant="warn">
            <span className="flex flex-wrap items-center justify-between gap-2">
              <span>
                Live market data is unavailable right now. Clusters are empty
                rather than showing stale or invented values.
              </span>
              <button
                type="button"
                onClick={onRetry}
                className="shrink-0 rounded-md border border-warning/40 bg-card px-2.5 py-1 text-[11px] font-bold text-warning transition-colors hover:bg-inset"
              >
                Retry
              </button>
            </span>
          </InlineNotice>
        </div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {[0, 1, 2, 3].map((item) => (
            <ClusterSkeleton key={item} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {clusters.map((cluster) => {
            const isExpanded = Boolean(expanded[cluster.id]);
            const visibleTokens = isExpanded
              ? cluster.tokens
              : cluster.tokens.slice(0, VISIBLE_TOKENS);

            return (
              <section
                key={cluster.id}
                aria-labelledby={`cluster-${cluster.id}`}
                className="flex flex-col rounded-xl border border-frame bg-card p-5 shadow-card"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2
                      id={`cluster-${cluster.id}`}
                      className="font-display text-base font-extrabold tracking-tight text-ink"
                    >
                      {cluster.title}
                    </h2>
                    <p className="mt-0.5 text-xs text-muted">
                      {cluster.description}
                    </p>
                  </div>
                  <span className="rounded border border-line bg-inset px-2 py-1 font-mono text-[9px] font-semibold uppercase tracking-wider text-muted">
                    {cluster.criterion}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between border-b border-line pb-2.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                  <span>{cluster.tokens.length} tokens</span>
                  <span>{cluster.metricLabel}</span>
                </div>

                {visibleTokens.length === 0 ? (
                  <p className="py-8 text-center text-xs text-muted">
                    No tokens currently meet this threshold.
                  </p>
                ) : (
                  <ul className="divide-y divide-line">
                    {visibleTokens.map((token) => (
                      <li
                        key={token.address}
                        className="flex items-center gap-3 py-2.5"
                      >
                        <TokenAvatar
                          symbol={token.symbol}
                          logoUrl={token.logo}
                          tint={token.tint}
                          className="h-8 w-8"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate font-display text-sm font-bold text-ink">
                              {token.symbol}
                            </span>
                            {token.verified ? (
                              <LuShieldCheck
                                className="h-3.5 w-3.5 shrink-0 text-positive"
                                aria-label="Curated token"
                              />
                            ) : (
                              <LuTriangleAlert
                                className="h-3.5 w-3.5 shrink-0 text-warning"
                                aria-label="Not on curated list"
                              />
                            )}
                          </div>
                          <p className="truncate text-[11px] text-muted">
                            {token.name}
                          </p>
                        </div>
                        <span
                          className={`font-mono text-xs font-semibold tabular-nums ${cluster.metricClass(token)}`}
                        >
                          {cluster.formatMetric(token)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onSwapToken(token.address)}
                          aria-label={`Swap ETH and ${token.symbol} in the terminal`}
                          title={`Swap ${token.symbol} in the terminal`}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-inset text-ink-soft transition-colors hover:border-frame hover:text-ink"
                        >
                          <LuArrowUpRight className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                {cluster.tokens.length > VISIBLE_TOKENS && (
                  <button
                    type="button"
                    onClick={() => toggleExpanded(cluster.id)}
                    className="mt-auto pt-3 text-left font-mono text-[10px] font-semibold uppercase tracking-wider text-accent transition-colors hover:underline"
                  >
                    {isExpanded
                      ? "Show fewer"
                      : `Show all ${cluster.tokens.length} tokens`}
                  </button>
                )}
              </section>
            );
          })}
        </div>
      )}

      <p className="mt-5 px-1 text-[11px] leading-relaxed text-muted">
        {rows.length} Base tokens in the current snapshot. Clusters are
        near-real-time (30–60s refresh), not a streaming price feed; missing
        values never count toward a threshold. The shield marks Chainiva&apos;s
        curated list — not an audit. Each swap uses a fresh 1inch quote.
      </p>
    </div>
  );
}
