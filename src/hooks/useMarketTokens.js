import { useQuery } from "@tanstack/react-query";
import { fetchMarketTokens } from "../lib/tokenApi";

/** Market snapshots refresh every minute; server cache is 30s. */
const MARKET_REFETCH_MS = 60_000;
const MARKET_STALE_TIME_MS = 30_000;

/**
 * Live DexScreener market snapshot for a fixed list of Base token addresses
 * (ticker + directory). Returns a map keyed by lowercase address.
 */
export function useMarketTokens(addresses) {
  const normalizedKey = addresses
    .map((address) => address.toLowerCase())
    .sort()
    .join(",");

  return useQuery({
    queryKey: ["market-tokens", normalizedKey],
    queryFn: ({ signal }) => fetchMarketTokens(addresses, { signal }),
    enabled: addresses.length > 0,
    staleTime: MARKET_STALE_TIME_MS,
    refetchInterval: MARKET_REFETCH_MS,
    retry: 1,
    select: (data) => data.tokens,
  });
}
