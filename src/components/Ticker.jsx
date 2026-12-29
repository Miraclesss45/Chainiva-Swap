// src/components/Ticker.jsx
import {
  formatPercentChange,
  formatUsdPrice,
  getChangeTextClass,
} from "../lib/format";

/**
 * "Popular on Base" strip: live price and 24h change for a curated set of
 * tokens. Chips load the token into the Swap Terminal. Scrolls horizontally
 * on narrow screens. While the market snapshot is loading each chip shows a
 * short skeleton bar; if it failed, the value reads "—" instead of pulsing
 * forever.
 */
export default function Ticker({
  tokens,
  marketTokens,
  isLoading = false,
  isError = false,
  activeAddress,
  onSelect,
}) {
  const activeLower = activeAddress ? activeAddress.toLowerCase() : null;

  return (
    <div className="border-b border-line bg-canvas">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2.5 sm:px-6">
        <span className="hidden shrink-0 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted sm:inline">
          POPULAR ON BASE
        </span>
        <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-2 overflow-x-auto">
          {tokens.map((token) => {
            const market = marketTokens?.[token.address.toLowerCase()] ?? null;
            const isActive = activeLower === token.address.toLowerCase();
            const priceText = market ? formatUsdPrice(market.priceUsd) : null;
            const changeText = market
              ? formatPercentChange(market.change24h)
              : null;

            return (
              <button
                key={token.address}
                type="button"
                onClick={() => onSelect(token.address)}
                aria-pressed={isActive}
                aria-label={`Load ${token.symbol} in the swap terminal`}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 font-mono text-[11px] transition-colors ${
                  isActive
                    ? "border-brand bg-brand/[0.07]"
                    : "border-line bg-card hover:border-frame"
                }`}
              >
                <span className="font-bold text-ink">{token.symbol}</span>
                {market ? (
                  <>
                    <span className="text-ink-soft tabular-nums">
                      {priceText}
                    </span>
                    <span
                      className={`font-semibold tabular-nums ${getChangeTextClass(market.change24h)}`}
                    >
                      {changeText}
                    </span>
                  </>
                ) : isError && !isLoading ? (
                  <span className="text-muted">—</span>
                ) : (
                  <span
                    aria-hidden="true"
                    className="h-3 w-16 animate-pulse rounded bg-line"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
