// src/components/Balance.jsx
import { useAccount, useBalance } from "wagmi";
import { base } from "wagmi/chains";
import {
  BALANCE_GC_TIME_MS,
  BALANCE_REFETCH_MS,
  BALANCE_STALE_TIME_MS,
} from "../config/constants";

/**
 * Compact chip showing the connected wallet's native ETH balance on Base.
 * Handles disconnected, loading, error, and loaded states inline.
 */
export default function Balance() {
  const { address, isConnected } = useAccount();

  const {
    data: ethBalance,
    isLoading,
    isError,
  } = useBalance({
    address,
    chainId: base.id,
    query: {
      enabled: Boolean(address) && isConnected,
      refetchInterval: BALANCE_REFETCH_MS,
      staleTime: BALANCE_STALE_TIME_MS,
      gcTime: BALANCE_GC_TIME_MS,
    },
  });

  if (!isConnected) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.03] px-3 py-1.5">
        <div className="h-1.5 w-1.5 shrink-0 rounded-full bg-slate-600" />
        <span className="font-mono text-[11px] tracking-wider text-slate-600">
          Not connected
        </span>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.03] px-3 py-1.5">
        <div className="h-3 w-3 shrink-0 animate-spin rounded-full border border-white/10 border-t-cyan-400" />
        <span className="font-mono text-[11px] tracking-wider text-slate-600">
          Loading…
        </span>
      </div>
    );
  }

  if (isError || !ethBalance) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-red-500/20 bg-red-500/[0.06] px-3 py-1.5">
        <div className="h-1.5 w-1.5 shrink-0 rounded-full bg-red-400" />
        <span className="font-mono text-[11px] tracking-wider text-red-400">
          Balance unavailable
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 rounded-lg border border-cyan-400/[0.12] bg-cyan-400/[0.04] px-3 py-1.5">
      <span className="relative flex h-1.5 w-1.5 shrink-0">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
      </span>
      <span className="shrink-0 font-mono text-[11px] uppercase tracking-wider text-slate-500">
        {ethBalance.symbol}
      </span>
      <span className="font-mono text-xs font-semibold text-cyan-400 tabular-nums">
        {Number(ethBalance.formatted).toFixed(5)}
      </span>
    </div>
  );
}
