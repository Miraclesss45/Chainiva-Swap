import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { getAddress } from "viem";
import { TOKEN_CACHE_TTL_MS } from "../config/constants";
import { ErrorCodes } from "../lib/errors";
import { fetchTokenData } from "../lib/tokenApi";

/** Five minutes: keep recently viewed tokens around while navigating. */
const TOKEN_QUERY_GC_TIME_MS = 5 * 60_000;

// Configuration/auth/lookup failures will not change by retrying immediately.
const NON_RETRYABLE_TOKEN_ERROR_CODES = new Set([
  ErrorCodes.INVALID_ADDRESS,
  ErrorCodes.NOT_CONFIGURED,
  ErrorCodes.PROVIDER_AUTH,
  ErrorCodes.TOKEN_NOT_FOUND,
]);

/**
 * Fetches Base token metadata + market data through /api/token.
 * React Query handles deduping, caching, retries, and cancellation (the query
 * function receives an AbortSignal that is forwarded to fetch).
 */
export function useTokenData(address) {
  // Normalize to an EIP-55 checksummed address for a stable query key. Invalid
  // input yields null, which disables the query.
  const checksummedAddress = useMemo(() => {
    try {
      return address ? getAddress(address) : null;
    } catch {
      return null;
    }
  }, [address]);

  return useQuery({
    queryKey: ["token", checksummedAddress?.toLowerCase() ?? null],
    queryFn: ({ signal }) =>
      fetchTokenData(checksummedAddress, { signal }),
    enabled: Boolean(checksummedAddress),
    staleTime: TOKEN_CACHE_TTL_MS,
    gcTime: TOKEN_QUERY_GC_TIME_MS,
    retry: (failureCount, error) => {
      // Deterministic failures (bad address, missing config, provider auth,
      // not found, client rate limits) shouldn't retry. Network/5xx failures
      // get up to two retries.
      if (NON_RETRYABLE_TOKEN_ERROR_CODES.has(error?.code)) return false;
      const status = error?.status;
      if (status >= 400 && status < 500) return false;
      return failureCount < 2;
    },
  });
}
