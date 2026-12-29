import { API_TIMEOUT_MS } from "../config/constants";
import { AppError, ErrorCodes } from "./errors";

/**
 * GETs JSON from one of our same-origin /api endpoints.
 *
 * The timeout is combined with the caller's AbortSignal (React Query cancels
 * in-flight requests when a query becomes stale/unmounted). Only an actual
 * timeout is reported as ErrorCodes.TIMEOUT; aborts from the caller are
 * rethrown untouched so React Query can treat them as cancellations.
 */
async function getJsonWithTimeout(url, { signal } = {}) {
  const controller = new AbortController();
  let didTimeout = false;
  const timeoutId = setTimeout(() => {
    didTimeout = true;
    controller.abort();
  }, API_TIMEOUT_MS);

  const abortFromCaller = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", abortFromCaller, { once: true });
  }

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { accept: "application/json" },
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      // The API encodes its error code/message in the JSON body.
      throw new AppError(
        body?.code || ErrorCodes.NETWORK,
        body?.error || `Request failed (${response.status})`,
        { status: response.status },
      );
    }
    return body;
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (didTimeout) {
      throw new AppError(ErrorCodes.TIMEOUT, "The request timed out.");
    }
    if (signal?.aborted) throw error;
    throw new AppError(
      ErrorCodes.NETWORK,
      "Could not reach the token service.",
    );
  } finally {
    clearTimeout(timeoutId);
    if (signal) signal.removeEventListener("abort", abortFromCaller);
  }
}

/** Looks up Base token metadata + market data through the /api/token proxy. */
export async function fetchTokenData(address, options = {}) {
  return getJsonWithTimeout(
    `/api/token?address=${encodeURIComponent(address)}`,
    options,
  );
}

/**
 * Fetches a DexScreener market snapshot for up to 30 Base token addresses
 * through the /api/market proxy. Returns `{ tokens: { [addressLower]: {...} } }`.
 */
export async function fetchMarketTokens(addresses, options = {}) {
  const body = await getJsonWithTimeout(
    `/api/market?addresses=${encodeURIComponent(addresses.join(","))}`,
    options,
  );
  return { tokens: body?.tokens && typeof body.tokens === "object" ? body.tokens : {} };
}

/**
 * Fetches one page of trending Base tokens through the /api/trending proxy.
 * Returns `{ tokens, page }` where each token has live GeckoTerminal market
 * data, or honest nulls for unavailable fields.
 */
export async function fetchTrendingTokens(page = 1, options = {}) {
  return getJsonWithTimeout(
    `/api/trending?page=${encodeURIComponent(page)}`,
    options,
  );
}

/** Fetches the current ETH/USD price through the /api/eth-price proxy. */
export async function fetchEthPrice(options = {}) {
  const body = await getJsonWithTimeout("/api/eth-price", options);
  const price = Number(body?.usd);
  if (!Number.isFinite(price) || price <= 0) {
    throw new AppError(ErrorCodes.PROVIDER_ERROR, "Invalid ETH price response.");
  }
  return price;
}
