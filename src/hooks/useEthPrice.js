import { useQuery } from "@tanstack/react-query";
import { ETH_PRICE_REFETCH_MS } from "../config/constants";
import { fetchEthPrice } from "../lib/tokenApi";

/**
 * Shared ETH/USD price query. Both the header and the swap widget call this
 * hook; React Query dedupes them into one request per refetch interval.
 */
export function useEthPrice() {
  return useQuery({
    queryKey: ["eth-price"],
    queryFn: ({ signal }) => fetchEthPrice({ signal }),
    refetchInterval: ETH_PRICE_REFETCH_MS,
    staleTime: ETH_PRICE_REFETCH_MS / 2,
    retry: 1,
  });
}
