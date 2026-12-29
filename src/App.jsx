// src/App.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAccount } from "wagmi";
import { base } from "wagmi/chains";
import { getAddress } from "viem";
import {
  LuCircleAlert,
  LuCoins,
  LuLoaderCircle,
  LuSearch,
  LuX,
} from "react-icons/lu";
import Footer from "./components/Footer";
import Header from "./components/Header";
import HowToSwap from "./components/HowToSwap";
import Ticker from "./components/Ticker";
import TokenInfo, { TokenInfoSkeleton } from "./components/TokenInfo";
import Swap from "./components/Swap";
import RecentSwaps from "./pages/RecentSwaps";
import RiskDisclosure from "./pages/RiskDisclosure";
import TokenClusters from "./pages/TokenClusters";
import TokenDirectory from "./pages/TokenDirectory";
import { useEthPrice } from "./hooks/useEthPrice";
import { useMarketTokens } from "./hooks/useMarketTokens";
import { useTokenData } from "./hooks/useTokenData";
import { useTrendingTokens } from "./hooks/useTrendingTokens";
import {
  buildListedFallbackToken,
  DEFAULT_STAGED_SYMBOL,
  DIRECTORY_ADDRESSES,
  getListedToken,
  LISTED_TOKENS,
  TICKER_TOKENS,
} from "./config/tokens";
import { getTokenLookupErrorMessage } from "./lib/errors";

// Hash routes rendered by the single-page app.
const ROUTES = ["swap", "directory", "clusters", "recent", "risk"];

// Well-known Base tokens offered as one-click lookup shortcuts.
const POPULAR_TOKENS = LISTED_TOKENS.slice(0, 5);

// The terminal opens with this curated token already loaded so the swap card
// is usable on first paint (especially on mobile, where it comes first).
const DEFAULT_TOKEN_ADDRESS =
  LISTED_TOKENS.find((token) => token.symbol === DEFAULT_STAGED_SYMBOL)
    ?.address ?? null;

function getRouteFromHash() {
  if (typeof window === "undefined") return "swap";
  const segment = window.location.hash
    .replace(/^#\/?/, "")
    .split(/[/?]/)[0]
    .toLowerCase();
  return ROUTES.includes(segment) ? segment : "swap";
}

/**
 * Application shell: hash-routed views (Swap Terminal, Token Directory,
 * Token Clusters, Recent Swaps, Risk disclosure) inside a shared header,
 * ticker and footer.
 *
 * Token lookups are server state owned by React Query (`useTokenData`). When
 * Moralis is unavailable, curated tokens fall back to the live DexScreener
 * snapshot from `/api/market` so lookup, the directory and the ticker keep
 * working with real data; arbitrary addresses still surface the honest error.
 */
export default function App({ theme = "light", onToggleTheme }) {
  const [route, setRoute] = useState(getRouteFromHash);
  const [addressInput, setAddressInput] = useState("");
  // Checksummed address last submitted to the lookup query (defaults to the
  // curated token shown on first load). Kept separately from the input so
  // typing doesn't trigger a fetch on every keystroke.
  const [lookupAddress, setLookupAddress] = useState(DEFAULT_TOKEN_ADDRESS);
  // Synchronous validation feedback for the form field.
  const [validationError, setValidationError] = useState("");
  // Lets the user hide a failed lookup error without clearing their input.
  const [isLookupErrorDismissed, setIsLookupErrorDismissed] = useState(false);
  const [isHowToHidden, setIsHowToHidden] = useState(false);

  const { isConnected, chain } = useAccount();
  const { data: ethPriceUsd = null } = useEthPrice();
  const {
    data: marketTokens,
    dataUpdatedAt: marketUpdatedAt,
    isPending: isMarketPending,
    isFetching: isMarketFetching,
    isError: isMarketError,
    refetch: refetchMarket,
  } = useMarketTokens(DIRECTORY_ADDRESSES);
  const {
    data: trendingPages,
    dataUpdatedAt: trendingUpdatedAt,
    error: trendingError,
    fetchNextPage: fetchNextTrendingPage,
    hasNextPage: hasMoreTrending,
    isFetchingNextPage: isLoadingMoreTrending,
    isFetching: isTrendingFetching,
    isPending: isTrendingPending,
    refetch: refetchTrending,
  } = useTrendingTokens();
  const trendingTokens = useMemo(
    () => (trendingPages?.pages ?? []).flatMap((page) => page?.tokens ?? []),
    [trendingPages],
  );
  const refreshMarketData = useCallback(() => {
    refetchMarket();
    refetchTrending();
  }, [refetchMarket, refetchTrending]);
  const marketDataUpdatedAt = Math.max(marketUpdatedAt, trendingUpdatedAt);
  const {
    data: tokenData,
    error: tokenQueryError,
    isFetching: isFetchingToken,
    refetch: refetchToken,
  } = useTokenData(lookupAddress);

  const isOnBaseNetwork = chain?.id === base.id;

  // ── Hash routing ──────────────────────────────────────────────────────────
  useEffect(() => {
    const handleHashChange = () => setRoute(getRouteFromHash());
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [route]);

  const navigate = useCallback((nextRoute) => {
    const nextHash = `#/${nextRoute}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
  }, []);

  // ── Token resolution ──────────────────────────────────────────────────────
  const listedToken = useMemo(
    () => getListedToken(lookupAddress),
    [lookupAddress],
  );

  const marketFallback = useMemo(() => {
    if (!listedToken) return null;
    const market = marketTokens?.[listedToken.address.toLowerCase()];
    return market ? buildListedFallbackToken(listedToken, market) : null;
  }, [listedToken, marketTokens]);

  // Prefer the full Moralis lookup; otherwise use the DexScreener fallback.
  const token = tokenData ?? marketFallback;

  // A curated token whose Moralis lookup failed still resolves through the
  // market snapshot (or is still waiting on it). Only hide the error while a
  // token is actually resolved or the curated fallback is still loading;
  // otherwise surface the provider error honestly.
  const isCuratedFallbackPending = Boolean(listedToken) && isMarketPending;
  const suppressLookupError =
    isLookupErrorDismissed ||
    Boolean(tokenData || marketFallback) ||
    isCuratedFallbackPending;
  const tokenLookupError =
    tokenQueryError && !suppressLookupError
      ? getTokenLookupErrorMessage(tokenQueryError)
      : "";
  const displayedError = validationError || tokenLookupError;

  const isLoadingToken =
    !token &&
    !displayedError &&
    (isFetchingToken || isCuratedFallbackPending);

  /**
   * Validates and submits an address to the token query.
   * Re-submitting the same address refetches it (bypassing the cache).
   * `addressOverride` is used by the ticker, directory and popular chips.
   */
  const lookupToken = useCallback(
    (addressOverride) => {
      const rawAddress = (addressOverride ?? addressInput).trim();
      if (addressOverride !== undefined) setAddressInput(addressOverride);
      setValidationError("");
      setIsLookupErrorDismissed(false);

      if (!/^0x[a-fA-F0-9]{40}$/.test(rawAddress)) {
        setValidationError("Enter a valid 0x… ERC-20 contract address.");
        return;
      }

      let checksummedAddress;
      try {
        checksummedAddress = getAddress(rawAddress);
      } catch {
        setValidationError("That doesn't look like a valid address.");
        return;
      }

      if (
        lookupAddress &&
        checksummedAddress.toLowerCase() === lookupAddress.toLowerCase()
      ) {
        refetchToken();
        if (getListedToken(checksummedAddress)) refetchMarket();
        return;
      }
      setLookupAddress(checksummedAddress);
    },
    [addressInput, lookupAddress, refetchMarket, refetchToken],
  );

  /** Loads a token into the terminal and switches to the swap route. */
  const openTokenInTerminal = useCallback(
    (address) => {
      lookupToken(address);
      navigate("swap");
    },
    [lookupToken, navigate],
  );

  const retryLookup = () => {
    if (!lookupAddress) return;
    setIsLookupErrorDismissed(false);
    refetchToken();
    if (listedToken) refetchMarket();
  };

  const pasteAddressFromClipboard = async () => {
    try {
      const clipboardText = await navigator.clipboard.readText();
      if (clipboardText) {
        setAddressInput(clipboardText.trim());
        setValidationError("");
        setIsLookupErrorDismissed(true);
      }
    } catch {
      // Clipboard permission unavailable: focus the field for manual pasting.
      document.getElementById("token-address")?.focus();
    }
  };

  const handleAddressInputChange = (event) => {
    setAddressInput(event.target.value);
    setValidationError("");
    // Hide an error from the previously submitted address while editing.
    setIsLookupErrorDismissed(true);
  };

  const clearAddressInput = () => {
    setAddressInput("");
    setValidationError("");
    setIsLookupErrorDismissed(true);
  };

  const dismissDisplayedError = () => {
    setValidationError("");
    setIsLookupErrorDismissed(true);
  };

  return (
    <div className="flex min-h-screen flex-col bg-canvas font-sans text-ink">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-brand px-4 py-2 text-sm font-bold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>

      <Header
        route={route}
        ethPriceUsd={ethPriceUsd}
        isConnected={isConnected}
        isOnBaseNetwork={isOnBaseNetwork}
        chainName={chain?.name}
        theme={theme}
        onToggleTheme={onToggleTheme}
      />

      {route === "swap" && (
        <Ticker
          tokens={TICKER_TOKENS}
          marketTokens={marketTokens}
          isLoading={isMarketPending || isMarketFetching}
          isError={isMarketError}
          activeAddress={lookupAddress}
          onSelect={openTokenInTerminal}
        />
      )}

      <main
        id="main"
        className="mx-auto w-full max-w-6xl flex-1 px-4 pb-4 pt-5 sm:px-6 sm:pt-7"
      >
        {route === "swap" && (
          <>
            <h1 className="sr-only">
              Chainiva Swap — swap ETH and Base tokens
            </h1>

            {/*
              Stacked order on every viewport: How to Swap → Token lookup →
              token details → Swap card.
            */}
            <div className="mx-auto flex max-w-xl flex-col gap-4 sm:gap-5">
              <HowToSwap
                isHidden={isHowToHidden}
                onToggle={() => setIsHowToHidden((hidden) => !hidden)}
              />

              {/* Token lookup form */}
              <section
                aria-labelledby="explorer-title"
                className="min-w-0 rounded-xl border border-frame bg-card p-4 shadow-card sm:p-5"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-brand/25 bg-brand/[0.07] text-accent">
                    <LuSearch className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h2
                      id="explorer-title"
                      className="font-display text-base font-extrabold tracking-tight text-ink"
                    >
                      Token lookup
                    </h2>
                    <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                      Base network · ERC-20
                    </p>
                  </div>
                </div>

                <form
                  className="mt-4"
                  onSubmit={(event) => {
                    event.preventDefault();
                    lookupToken();
                  }}
                >
                  <label htmlFor="token-address" className="sr-only">
                    Token contract address
                  </label>
                  <div className="relative">
                    <LuSearch
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                    />
                    <input
                      id="token-address"
                      type="text"
                      value={addressInput}
                      onChange={handleAddressInputChange}
                      placeholder="0x… token address"
                      autoComplete="off"
                      spellCheck="false"
                      className="h-12 w-full rounded-lg border border-line bg-inset pl-10 pr-[84px] font-mono text-sm text-ink placeholder-muted/70 transition-colors focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
                    />
                    <div className="absolute inset-y-0 right-2 flex items-center gap-0.5">
                      {addressInput && (
                        <button
                          type="button"
                          onClick={clearAddressInput}
                          aria-label="Clear token address"
                          className="flex h-8 w-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-line/50 hover:text-ink"
                        >
                          <LuX className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={pasteAddressFromClipboard}
                        className="rounded-md px-2 py-1.5 font-mono text-[11px] font-semibold text-accent transition-colors hover:bg-brand/[0.08]"
                      >
                        Paste
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isFetchingToken || !addressInput.trim()}
                    className={`mt-2.5 flex h-12 w-full items-center justify-center gap-2 rounded-lg text-sm font-bold tracking-tight transition-all duration-150 ${
                      isFetchingToken || !addressInput.trim()
                        ? "cursor-not-allowed border border-line bg-inset text-muted/70"
                        : "bg-brand text-white hover:bg-brand-strong active:scale-[0.99]"
                    }`}
                  >
                    {isFetchingToken && addressInput.trim() ? (
                      <>
                        <LuLoaderCircle
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                        Looking up token…
                      </>
                    ) : (
                      <>
                        <LuSearch className="h-4 w-4" aria-hidden="true" />
                        Fetch token data
                      </>
                    )}
                  </button>
                </form>

                {displayedError && (
                  <div
                    role="alert"
                    className="mt-3 flex animate-fade-in items-start gap-2.5 rounded-lg border border-negative/25 bg-negative-soft px-3.5 py-2.5 text-xs text-negative"
                  >
                    <LuCircleAlert
                      className="mt-0.5 h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <p className="min-w-0 flex-1 break-words leading-relaxed">
                      {displayedError}
                    </p>
                    {tokenLookupError && (
                      <button
                        type="button"
                        onClick={retryLookup}
                        className="shrink-0 rounded-md border border-negative/30 bg-card px-2 py-0.5 text-[11px] font-bold text-negative transition-colors hover:bg-inset"
                      >
                        Retry
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={dismissDisplayedError}
                      aria-label="Dismiss error"
                      className="-mr-1 -mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-negative/70 transition-colors hover:bg-negative/10 hover:text-negative"
                    >
                      <LuX className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}

                <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                  <span className="mr-0.5 text-[11px] text-muted">Popular:</span>
                  {POPULAR_TOKENS.map((popularToken) => (
                    <button
                      key={popularToken.symbol}
                      type="button"
                      disabled={isFetchingToken}
                      onClick={() => lookupToken(popularToken.address)}
                      className="rounded-full border border-line bg-card px-2.5 py-1 font-mono text-[11px] font-semibold text-ink-soft transition-colors hover:border-frame hover:bg-inset hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {popularToken.symbol}
                    </button>
                  ))}
                </div>

                <p className="mt-3 text-[11px] leading-relaxed text-muted">
                  Paste any Base ERC-20 contract address. Market data comes from
                  Moralis and DexScreener; quotes from 1inch.
                </p>
              </section>

              {/* Token details, loading skeleton, or empty prompt */}
              <div>
                {isLoadingToken ? (
                  <TokenInfoSkeleton />
                ) : token ? (
                  <TokenInfo key={token.address} token={token} />
                ) : !displayedError ? (
                  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-card px-6 py-10 text-center">
                    <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-line bg-inset text-muted">
                      <LuCoins className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <p className="font-display text-sm font-bold text-ink">
                      No token selected
                    </p>
                    <p className="mt-1 max-w-xs text-xs leading-relaxed text-muted">
                      Search for a Base token above to see price, liquidity and
                      market data.
                    </p>
                  </div>
                ) : null}
              </div>

              {/* Swap card */}
              <div id="swap-card" className="w-full scroll-mt-24">
                <Swap key={token?.address ?? "no-token"} token={token} />
              </div>
            </div>
          </>
        )}

        {route === "directory" && (
          <TokenDirectory
            marketTokens={marketTokens}
            trendingTokens={trendingTokens}
            isMarketLoading={isMarketPending || isMarketFetching}
            isMarketError={isMarketError}
            trendingError={trendingError}
            onRetryMarket={refetchMarket}
            onLoadMoreTrending={fetchNextTrendingPage}
            hasMoreTrending={hasMoreTrending}
            isLoadingMoreTrending={isLoadingMoreTrending}
            onRetryTrending={() => refetchTrending()}
            onSwapToken={openTokenInTerminal}
            ethPriceUsd={ethPriceUsd}
          />
        )}

        {route === "clusters" && (
          <TokenClusters
            marketTokens={marketTokens}
            trendingTokens={trendingTokens}
            isLoading={
              isMarketPending &&
              isTrendingPending &&
              !marketTokens &&
              trendingTokens.length === 0
            }
            isFetching={isMarketFetching || isTrendingFetching}
            isError={isMarketError || Boolean(trendingError)}
            onRetry={refreshMarketData}
            onSwapToken={openTokenInTerminal}
            dataUpdatedAt={marketDataUpdatedAt}
          />
        )}

        {route === "recent" && <RecentSwaps />}

        {route === "risk" && <RiskDisclosure />}
      </main>

      <Footer />
    </div>
  );
}
