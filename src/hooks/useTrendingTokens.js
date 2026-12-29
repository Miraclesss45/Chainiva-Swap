import { useInfiniteQuery } from "@tanstack/react-query";
import { MAX_TRENDING_PAGE, TRENDING_CACHE_TTL_MS } from "../config/constants";
import { ErrorCodes } from "../lib/errors";
import { fetchTrendingTokens } from "../lib/tokenApi";

/**
 * Paginated trending Base tokens from GeckoTerminal via /api/trending.
 * Starts with page 1; call `fetchNextPage` to append up to MAX_TRENDING_PAGE
 * pages. Server cache is 60s, matching the client staleTime.
 */
export function useTrendingTokens() {
  return useInfiniteQuery({
    queryKey: ["trending-base-tokens"],
    queryFn: ({ pageParam, signal }) => fetchTrendingTokens(pageParam, { signal }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage?.page < MAX_TRENDING_PAGE ? lastPage.page + 1 : undefined,
    staleTime: TRENDING_CACHE_TTL_MS,
    refetchInterval: TRENDING_CACHE_TTL_MS,
    // A 429 needs a pause, not an immediate second request.
    retry: (failureCount, error) =>
      error?.code !== ErrorCodes.RATE_LIMIT && failureCount < 1,
  });
}
