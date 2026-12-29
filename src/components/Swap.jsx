// src/components/Swap.jsx
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  LuArrowUpDown,
  LuExternalLink,
  LuInfo,
  LuSettings2,
  LuTriangleAlert,
} from "react-icons/lu";
import {
  useAccount,
  useBalance,
  usePublicClient,
  useSwitchChain,
  useWalletClient,
} from "wagmi";
import { base } from "wagmi/chains";
import { formatUnits, getAddress } from "viem";
import { useModal } from "connectkit";
import ERC20ABI from "../abis/ERC20.json";
import { explorer, NATIVE_TOKEN_ADDRESS } from "../config/chain";
import {
  APPROVAL_RECEIPT_TIMEOUT_MS,
  BALANCE_GC_TIME_MS,
  BALANCE_REFETCH_MS,
  BALANCE_STALE_TIME_MS,
  DEFAULT_SLIPPAGE,
  ETH_GAS_RESERVE_MULTIPLIER,
  FALLBACK_GAS_PRICE_WEI,
  GAS_FALLBACK_ETH,
  HIGH_PRICE_IMPACT,
  MAX_PRICE_IMPACT,
  MAX_REASONABLE_NETWORK_FEE_ETH,
  MAX_SWAP_HISTORY,
  MIN_ETH_GAS_RESERVE,
  QUOTE_DEBOUNCE_MS,
  SWAP_GAS_LIMIT_FALLBACK,
  SWAP_GAS_LIMIT_MULTIPLIER,
  TX_RECEIPT_TIMEOUT_MS,
} from "../config/constants";
import { useEthPrice } from "../hooks/useEthPrice";
import { AppError, ErrorCodes, getSwapErrorMessage } from "../lib/errors";
import { saveSwapHistoryEntry } from "../lib/history";
import {
  formatFixedDecimal,
  formatMaxBalance,
  parseEtherOrZero,
  parseUnitsOrZero,
  sanitizeDecimalInput,
  trimTrailingZeros,
  truncateDecimals,
} from "../lib/format";
import {
  assertSafeSwapTransaction,
  fetchOneInchQuote,
  fetchOneInchSwap,
} from "../lib/oneinch";
import DetailRow from "./swap/DetailRow";
import FlipDirectionButton from "./swap/FlipDirectionButton";
import InlineNotice from "./swap/InlineNotice";
import SlippageSettingsModal from "./swap/SlippageSettingsModal";
import SwapActionButton from "./swap/SwapActionButton";
import SwapAmountPanel from "./swap/SwapAmountPanel";
import SwapReviewModal from "./swap/SwapReviewModal";
import { getPriceImpactColor } from "./swap/priceImpact";

// Unlimited ERC-20 allowance: 2^256 - 1. The router spends only the exact swap
// amount per transaction, so this avoids an approval before every trade.
const MAX_UINT256 = 2n ** 256n - 1n;

// Identifies which amount field the user last edited. The other field is
// filled from the 1inch quote.
const SWAP_SIDE = {
  PAY: "pay",
  RECEIVE: "receive",
};

/** Formats a quote output amount (raw token units) as a short decimal string. */
function formatQuoteOutput(rawAmount, decimals) {
  const fullPrecision = trimTrailingZeros(
    formatUnits(BigInt(rawAmount), decimals),
  );
  return truncateDecimals(fullPrecision, 10);
}

/**
 * Swap widget for a single Base ERC-20 token <-> ETH.
 *
 * Direction state (`isTokenToEth`):
 *   false -> pay ETH, receive the selected token (default)
 *   true  -> pay the selected token, receive ETH
 *
 * The user edits one side (`activeSide`); after a short debounce the other
 * side is populated from a 1inch quote. Submitting re-fetches executable
 * calldata, validates it, approves the exact spender if needed, simulates the
 * call, and only then asks the wallet to send it.
 */
export default function Swap({ token, initialEthAmount = "" }) {
  const { address: walletAddress, isConnected, chain } = useAccount();
  const { setOpen: openConnectModal } = useModal();
  // Shared with the header: React Query dedupes the underlying /api/eth-price.
  const { data: ethPriceUsd = null } = useEthPrice();

  const tokenContractAddress = useMemo(() => {
    try {
      return token?.address ? getAddress(token.address) : null;
    } catch {
      return null;
    }
  }, [token?.address]);

  // ETH balance on Base, used for gas reserves and max-ETH calculations.
  const { data: ethBalanceData, refetch: refetchEthBalance } = useBalance({
    address: walletAddress,
    chainId: base.id,
    query: {
      enabled: Boolean(walletAddress) && isConnected,
      refetchInterval: BALANCE_REFETCH_MS,
      staleTime: BALANCE_STALE_TIME_MS,
      gcTime: BALANCE_GC_TIME_MS,
    },
  });

  // Selected token balance on Base.
  const { data: tokenBalanceData, refetch: refetchTokenBalance } = useBalance({
    address: walletAddress,
    token: tokenContractAddress ?? undefined,
    chainId: base.id,
    query: {
      enabled:
        Boolean(walletAddress) && isConnected && Boolean(tokenContractAddress),
      refetchInterval: BALANCE_REFETCH_MS,
      staleTime: BALANCE_STALE_TIME_MS,
      gcTime: BALANCE_GC_TIME_MS,
    },
  });

  const ethBalance = Number(ethBalanceData?.formatted ?? 0);
  const tokenBalance = Number(tokenBalanceData?.formatted ?? 0);

  const { data: walletClient } = useWalletClient({ chainId: base.id });
  const publicClient = usePublicClient({ chainId: base.id });
  const { switchChain } = useSwitchChain();

  // ── Form state ────────────────────────────────────────────────────────────
  const [ethAmount, setEthAmount] = useState(() =>
    initialEthAmount ? sanitizeDecimalInput(initialEthAmount) : "",
  );
  const [tokenAmount, setTokenAmount] = useState("");
  const [isTokenToEth, setIsTokenToEth] = useState(false);
  const [activeSide, setActiveSide] = useState(SWAP_SIDE.PAY);
  const [slippagePercent, setSlippagePercent] = useState(DEFAULT_SLIPPAGE);

  // ── Quote state ───────────────────────────────────────────────────────────
  const [isQuoteLoading, setIsQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState("");
  // Estimated network fee in ETH (string), or null when unavailable.
  const [estimatedNetworkFeeEth, setEstimatedNetworkFeeEth] = useState(null);

  // ── Transaction state ─────────────────────────────────────────────────────
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [swapError, setSwapError] = useState("");
  const [confirmedSwap, setConfirmedSwap] = useState(null);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);

  // Shared submit guard: React state updates are async, so rapid double-clicks
  // could start a second swap before the button re-renders as disabled.
  const isSubmittingRef = useRef(false);
  // The debounced quote effect reads the client through a ref so a new client
  // instance (e.g. reconnect) doesn't cancel/restart an in-flight quote.
  const publicClientRef = useRef(publicClient);

  useEffect(() => {
    publicClientRef.current = publicClient;
  }, [publicClient]);

  // ── Derived token / pair data ─────────────────────────────────────────────
  const tokenSymbol = token?.symbol ?? "TOKEN";
  // Prefer the balance query's on-chain decimals; fall back to token metadata.
  const tokenDecimals =
    tokenBalanceData?.decimals ?? token?.decimals ?? 18;
  const tokenPriceUsd = Number(token?.priceUsd) || null;
  const tokenLogoUrl = token?.logo || token?.dexLogo || null;
  const isOnBaseNetwork = chain?.id === base.id;

  // `isPayEth` means the pay side is native ETH (direction: ETH -> token).
  const isPayEth = !isTokenToEth;
  const payAmount = isTokenToEth ? tokenAmount : ethAmount;
  const receiveAmount = isTokenToEth ? ethAmount : tokenAmount;
  const receiveSymbol = isTokenToEth ? "ETH" : tokenSymbol;
  const receiveDecimals = isTokenToEth ? 18 : tokenDecimals;
  // The amount currently being edited drives the next quote request.
  const activeAmount =
    activeSide === SWAP_SIDE.PAY ? payAmount : receiveAmount;

  // ── Quote fetching ────────────────────────────────────────────────────────
  // After the user stops typing for QUOTE_DEBOUNCE_MS, ask 1inch for a quote on
  // the active side and write the result into the opposite (calculated) side.
  useEffect(() => {
    // Writes to whichever field the user is NOT editing.
    const setCalculatedField = (nextValue) => {
      if (activeSide === SWAP_SIDE.PAY) {
        if (isPayEth) setTokenAmount(nextValue);
        else setEthAmount(nextValue);
      } else if (isPayEth) {
        setEthAmount(nextValue);
      } else {
        setTokenAmount(nextValue);
      }
    };

    if (!tokenContractAddress || !activeAmount || Number(activeAmount) <= 0) {
      setCalculatedField("");
      setEstimatedNetworkFeeEth(null);
      setIsQuoteLoading(false);
      setQuoteError("");
      return;
    }

    const abortController = new AbortController();
    let isCancelled = false;
    setIsQuoteLoading(true);
    setQuoteError("");

    const debounceTimer = setTimeout(async () => {
      try {
        // If the user is editing the pay side, the source asset is what they
        // pay; otherwise it is the receive asset (reverse quote).
        const sourceIsEth =
          activeSide === SWAP_SIDE.PAY ? isPayEth : !isPayEth;
        const destinationIsEth = !sourceIsEth;
        const sourceTokenAddress = sourceIsEth
          ? NATIVE_TOKEN_ADDRESS
          : tokenContractAddress;
        const destinationTokenAddress = destinationIsEth
          ? NATIVE_TOKEN_ADDRESS
          : tokenContractAddress;
        const amountWei = sourceIsEth
          ? parseEtherOrZero(activeAmount)
          : parseUnitsOrZero(activeAmount, tokenDecimals);

        if (amountWei <= 0n) {
          if (!isCancelled) {
            setCalculatedField("");
            setEstimatedNetworkFeeEth(null);
            setIsQuoteLoading(false);
            setQuoteError("");
          }
          return;
        }

        const quote = await fetchOneInchQuote({
          srcToken: sourceTokenAddress,
          dstToken: destinationTokenAddress,
          amountWei,
          signal: abortController.signal,
        });
        if (isCancelled) return;

        setCalculatedField(
          formatQuoteOutput(
            quote.destinationAmountWei,
            destinationIsEth ? 18 : tokenDecimals,
          ),
        );

        // Convert 1inch's gas-unit estimate into an ETH fee using the latest
        // base fee (falling back to eth_gasPrice). Values outside a sane range
        // are discarded so the UI shows "—" instead of a bogus fee.
        try {
          const client = publicClientRef.current;
          if (!client) throw new Error("No public client available");
          const latestBlock = await client.getBlock({ blockTag: "latest" });
          const gasPriceWei = latestBlock.baseFeePerGas
            ? BigInt(quote.estimatedGasUnits) * latestBlock.baseFeePerGas
            : BigInt(quote.estimatedGasUnits) * (await client.getGasPrice());
          const gasCostEth = Number(formatUnits(gasPriceWei, 18));
          const isSaneGasCost =
            Number.isFinite(gasCostEth) &&
            gasCostEth > 0 &&
            gasCostEth <= MAX_REASONABLE_NETWORK_FEE_ETH;
          setEstimatedNetworkFeeEth(
            isSaneGasCost ? trimTrailingZeros(gasCostEth.toFixed(8)) : null,
          );
        } catch {
          setEstimatedNetworkFeeEth(null);
        }
      } catch (error) {
        if (isCancelled || abortController.signal.aborted) return;
        // Drop the previous calculated amount so stale quote data is not
        // shown alongside the new error.
        setCalculatedField("");
        setEstimatedNetworkFeeEth(null);
        setQuoteError(getSwapErrorMessage(error));
      } finally {
        if (!isCancelled) setIsQuoteLoading(false);
      }
    }, QUOTE_DEBOUNCE_MS);

    return () => {
      isCancelled = true;
      abortController.abort();
      clearTimeout(debounceTimer);
    };
  }, [
    activeAmount,
    activeSide,
    isPayEth,
    tokenContractAddress,
    tokenDecimals,
  ]);

  // ── Derived quote metrics ─────────────────────────────────────────────────
  // Minimum amount received if slippage pushes the price against the user.
  const minimumReceived = useMemo(() => {
    const receiveNumber = Number(receiveAmount);
    if (!Number.isFinite(receiveNumber) || receiveNumber <= 0) return "0";
    return formatFixedDecimal(
      receiveNumber * (1 - slippagePercent / 100),
      Math.min(receiveDecimals, 18),
    );
  }, [receiveAmount, slippagePercent, receiveDecimals]);

  const minimumReceivedDisplay = useMemo(() => {
    if (minimumReceived === "0") return "0";
    const displayDecimals = Math.abs(Number(minimumReceived)) >= 1 ? 6 : 10;
    return (
      trimTrailingZeros(
        truncateDecimals(minimumReceived, displayDecimals),
      ) || "0"
    );
  }, [minimumReceived]);

  // Price impact needs USD values for both legs. It is left null when either
  // price is unavailable so the UI hides the row instead of guessing.
  const priceImpactPercent = useMemo(() => {
    if (!receiveAmount || Number(receiveAmount) <= 0) return null;
    if (!tokenPriceUsd || !ethPriceUsd) return null;
    const payValueUsd = isTokenToEth
      ? Number(tokenAmount) * tokenPriceUsd
      : Number(ethAmount) * ethPriceUsd;
    const receiveValueUsd = isTokenToEth
      ? Number(ethAmount) * ethPriceUsd
      : Number(tokenAmount) * tokenPriceUsd;
    if (
      !Number.isFinite(payValueUsd) ||
      payValueUsd <= 0 ||
      !Number.isFinite(receiveValueUsd) ||
      receiveValueUsd < 0
    ) {
      return null;
    }
    return Math.abs(
      ((payValueUsd - receiveValueUsd) / payValueUsd) * 100,
    );
  }, [
    ethAmount,
    tokenAmount,
    ethPriceUsd,
    tokenPriceUsd,
    isTokenToEth,
    receiveAmount,
  ]);

  const priceImpactColor = getPriceImpactColor(priceImpactPercent);

  // ETH needed for the swap plus a gas cushion. Token -> ETH swaps only need
  // gas (ethAmount is the receive side in that direction).
  const gasCostEth =
    estimatedNetworkFeeEth !== null
      ? Number(estimatedNetworkFeeEth)
      : GAS_FALLBACK_ETH;
  const requiredEthAmount =
    (isTokenToEth ? 0 : Number(ethAmount || 0)) +
    gasCostEth * ETH_GAS_RESERVE_MULTIPLIER;
  const hasInsufficientEth =
    isConnected && requiredEthAmount > ethBalance && requiredEthAmount > 0;
  const hasInsufficientToken =
    isConnected &&
    isTokenToEth &&
    Boolean(tokenAmount) &&
    Number(tokenAmount) > tokenBalance &&
    Number(tokenAmount) > 0;

  const ethAmountUsdText =
    ethAmount && Number(ethAmount) > 0 && ethPriceUsd
      ? `≈ $${(Number(ethAmount) * ethPriceUsd).toLocaleString(undefined, {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}`
      : "";
  const tokenAmountUsdText =
    tokenAmount && Number(tokenAmount) > 0 && tokenPriceUsd
      ? `≈ $${(Number(tokenAmount) * tokenPriceUsd).toLocaleString(undefined, {
          minimumFractionDigits: 2,
          maximumFractionDigits: 6,
        })}`
      : "";

  // ── Local swap history ────────────────────────────────────────────────────
  // Best-effort localStorage record of confirmed swaps shown in Recent Swaps.
  // Informational only — it never drives balances or transaction state.
  const saveSwapToHistory = useCallback(
    (hash, direction, summary) => {
      const historyEntry = {
        hash,
        timestamp: Date.now(),
        type: direction,
        tokenAddress: tokenContractAddress,
        tokenSymbol,
        summary,
        status: "success",
      };
      saveSwapHistoryEntry(historyEntry, MAX_SWAP_HISTORY);
    },
    [tokenContractAddress, tokenSymbol],
  );

  /**
   * Grants the router an unlimited allowance for the selected token and waits
   * for the approval to be mined.
   *
   * `spender` is the transaction target returned by 1inch after
   * assertSafeSwapTransaction has accepted it, so the approval can only ever go
   * to the allowlisted router.
   */
  const approveSpender = async (spender) => {
    if (!walletClient || !publicClient) {
      throw new AppError(
        ErrorCodes.APPROVAL_FAILED,
        "Wallet is not ready. Try reconnecting.",
      );
    }
    try {
      const approvalHash = await walletClient.writeContract({
        address: tokenContractAddress,
        abi: ERC20ABI,
        functionName: "approve",
        args: [spender, MAX_UINT256],
      });
      const approvalReceipt = await publicClient.waitForTransactionReceipt({
        hash: approvalHash,
        timeout: APPROVAL_RECEIPT_TIMEOUT_MS,
      });
      if (approvalReceipt.status !== "success") {
        throw new AppError(
          ErrorCodes.APPROVAL_FAILED,
          "Approval transaction reverted.",
        );
      }
    } catch (error) {
      if (error instanceof AppError) throw error;
      const rawMessage = error?.shortMessage || error?.message || "";
      if (
        /user rejected|rejected the request|denied transaction/i.test(
          rawMessage,
        )
      ) {
        throw new AppError(
          ErrorCodes.USER_REJECTED,
          "Approval rejected in your wallet.",
        );
      }
      if (/timed out|timeout/i.test(rawMessage)) {
        throw new AppError(
          ErrorCodes.TIMEOUT,
          "Approval transaction timed out.",
        );
      }
      throw new AppError(
        ErrorCodes.APPROVAL_FAILED,
        "Token approval failed.",
      );
    }
  };

  /**
   * Requests a network switch to Base and reports wallet rejections/failures
   * inline instead of leaving an unhandled promise rejection.
   */
  const switchToBaseNetwork = async () => {
    setSwapError("");
    try {
      await switchChain({ chainId: base.id });
    } catch (error) {
      const rawMessage = error?.shortMessage || error?.message || "";
      setSwapError(
        /user rejected|rejected the request|denied transaction/i.test(
          rawMessage,
        )
          ? "Network switch rejected in your wallet."
          : "Couldn't switch to Base. Try again in your wallet.",
      );
    }
  };

  /**
   * Full swap submission flow:
   * 1. Re-check wallet/connection/network/balance preconditions.
   * 2. Fetch fresh executable calldata from 1inch with a deadline.
   * 3. Validate target router + native value, then approve that exact spender
   *    if the token allowance is too low.
   * 4. Simulate the exact call via eth_call; abort with a friendly error if it
   *    would revert.
   * 5. Send the transaction, wait for the receipt, and record success.
   */
  const submitSwap = async () => {
    if (isSubmittingRef.current) return;
    setSwapError("");
    setConfirmedSwap(null);

    if (!isConnected) {
      openConnectModal(true);
      setIsReviewModalOpen(false);
      return;
    }
    if (!isOnBaseNetwork) {
      setIsReviewModalOpen(false);
      await switchToBaseNetwork();
      return;
    }
    if (!payAmount || Number(payAmount) <= 0) {
      setSwapError("Enter an amount to swap.");
      return;
    }
    if (!receiveAmount || Number(receiveAmount) <= 0) {
      setSwapError("Wait for a quote before swapping.");
      return;
    }
    if (!walletAddress || !walletClient || !publicClient) {
      setSwapError("Wallet is not ready. Try reconnecting.");
      return;
    }
    if (hasInsufficientEth) {
      setSwapError(
        `You need about ${requiredEthAmount.toFixed(6)} ETH to cover the swap and gas.`,
      );
      return;
    }
    if (hasInsufficientToken) {
      setSwapError(`Insufficient ${tokenSymbol} balance.`);
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);

    try {
      // Direction-specific amounts. Native value is attached only when ETH is
      // the pay asset; token -> ETH swaps send no ETH value.
      const isPayingEth = !isTokenToEth;
      const sourceTokenAddress = isPayingEth
        ? NATIVE_TOKEN_ADDRESS
        : tokenContractAddress;
      const destinationTokenAddress = isPayingEth
        ? tokenContractAddress
        : NATIVE_TOKEN_ADDRESS;
      const amountWei = isPayingEth
        ? parseEtherOrZero(ethAmount)
        : parseUnitsOrZero(tokenAmount, tokenDecimals);
      if (amountWei <= 0n) {
        throw new AppError(
          ErrorCodes.QUOTE_FAILED,
          "Amount must be greater than 0.",
        );
      }
      const nativeValueWei = isPayingEth ? amountWei : 0n;

      const swapTransaction = await fetchOneInchSwap({
        srcToken: sourceTokenAddress,
        dstToken: destinationTokenAddress,
        amountWei,
        fromAddress: walletAddress,
        slippagePercent,
      });

      // Never sign unvalidated calldata: target must be the known 1inch router
      // and tx.value must equal what the user is actually spending.
      assertSafeSwapTransaction(swapTransaction, {
        expectedNativeValueWei: nativeValueWei,
      });
      const spenderAddress = getAddress(swapTransaction.to);

      if (!isPayingEth) {
        const currentAllowance = await publicClient.readContract({
          address: tokenContractAddress,
          abi: ERC20ABI,
          functionName: "allowance",
          args: [walletAddress, spenderAddress],
        });
        if (BigInt(currentAllowance) < amountWei) {
          await approveSpender(spenderAddress);
        }
      }

      // Dry-run the exact call from the user's address. If this reverts, the
      // real transaction would also revert, so don't prompt the wallet.
      try {
        await publicClient.call({
          account: walletAddress,
          to: spenderAddress,
          data: swapTransaction.data,
          value: nativeValueWei,
        });
      } catch (simulationError) {
        const rawMessage =
          simulationError?.shortMessage || simulationError?.message || "";
        if (/user rejected|denied transaction/i.test(rawMessage)) {
          throw new AppError(
            ErrorCodes.USER_REJECTED,
            "Transaction rejected in your wallet.",
          );
        }
        if (/slippage|INSUFFICIENT_OUTPUT/i.test(rawMessage)) {
          throw new AppError(
            ErrorCodes.SLIPPAGE,
            "Price moved past your slippage tolerance.",
          );
        }
        throw new AppError(
          ErrorCodes.SIMULATION_FAILED,
          "This swap would fail on-chain.",
          { cause: simulationError },
        );
      }

      // Fee parameters: prefer EIP-1559 values estimated from the latest block,
      // falling back to the gasPrice supplied by 1inch.
      let maxFeePerGas;
      let maxPriorityFeePerGas;
      try {
        const [latestBlock, suggestedPriorityFee] = await Promise.all([
          publicClient.getBlock({ blockTag: "latest" }),
          publicClient.estimateMaxPriorityFeePerGas(),
        ]);
        const baseFee =
          latestBlock.baseFeePerGas ??
          BigInt(swapTransaction.gasPrice ?? FALLBACK_GAS_PRICE_WEI);
        maxPriorityFeePerGas = suggestedPriorityFee;
        maxFeePerGas = baseFee * 2n + suggestedPriorityFee;
      } catch {
        maxFeePerGas = BigInt(
          swapTransaction.gasPrice ?? FALLBACK_GAS_PRICE_WEI,
        );
        maxPriorityFeePerGas = BigInt(
          swapTransaction.gasPrice ?? FALLBACK_GAS_PRICE_WEI,
        );
      }

      const swapHash = await walletClient.sendTransaction({
        to: spenderAddress,
        data: swapTransaction.data,
        value: nativeValueWei,
        gas: BigInt(
          Math.ceil(
            Number(swapTransaction.gas ?? SWAP_GAS_LIMIT_FALLBACK) *
              SWAP_GAS_LIMIT_MULTIPLIER,
          ),
        ),
        maxFeePerGas,
        maxPriorityFeePerGas,
      });

      const swapReceipt = await publicClient.waitForTransactionReceipt({
        hash: swapHash,
        timeout: TX_RECEIPT_TIMEOUT_MS,
      });
      if (swapReceipt.status !== "success") {
        throw new AppError(
          ErrorCodes.TX_REVERTED,
          "Transaction reverted on-chain.",
        );
      }

      const summary = `${payAmount} ${isTokenToEth ? tokenSymbol : "ETH"} → ${receiveAmount} ${receiveSymbol}`;
      setConfirmedSwap({ hash: swapHash, summary });
      saveSwapToHistory(
        swapHash,
        isTokenToEth ? "TOKEN_TO_ETH" : "ETH_TO_TOKEN",
        summary,
      );

      // Clear the form and refresh both balances after a confirmed swap.
      setEthAmount("");
      setTokenAmount("");
      refetchEthBalance();
      if (tokenContractAddress) refetchTokenBalance();
    } catch (error) {
      setSwapError(getSwapErrorMessage(error));
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
      setIsReviewModalOpen(false);
    }
  };

  /** Fills one side with the wallet's full balance (keeping gas for ETH). */
  const applyMaxAmount = (side) => {
    const getMaxEthAmount = () => {
      if (!ethBalanceData?.value) return "0";
      // Hold back an ETH buffer for gas so the resulting swap can still pay it.
      const gasReserveEth =
        Number(estimatedNetworkFeeEth ?? GAS_FALLBACK_ETH) *
        ETH_GAS_RESERVE_MULTIPLIER;
      const gasReserveWei = BigInt(
        Math.ceil(
          Math.max(gasReserveEth, MIN_ETH_GAS_RESERVE) * 1e18,
        ),
      );
      const spendableWei =
        ethBalanceData.value > gasReserveWei
          ? ethBalanceData.value - gasReserveWei
          : 0n;
      return formatUnits(spendableWei, 18);
    };
    const getMaxTokenAmount = () =>
      tokenBalanceData?.value
        ? formatUnits(tokenBalanceData.value, tokenDecimals)
        : "0";

    setActiveSide(side);
    if (side === SWAP_SIDE.PAY) {
      if (isTokenToEth) {
        setTokenAmount(getMaxTokenAmount());
        setEthAmount("");
      } else {
        setEthAmount(getMaxEthAmount());
        setTokenAmount("");
      }
    } else if (isTokenToEth) {
      setEthAmount(getMaxEthAmount());
      setTokenAmount("");
    } else {
      setTokenAmount(getMaxTokenAmount());
      setEthAmount("");
    }
    setConfirmedSwap(null);
    setSwapError("");
    setQuoteError("");
  };

  /** Resets both fields and reverses the swap direction. */
  const flipSwapDirection = () => {
    setIsTokenToEth((previous) => !previous);
    setActiveSide(SWAP_SIDE.PAY);
    setEthAmount("");
    setTokenAmount("");
    setEstimatedNetworkFeeEth(null);
    setSwapError("");
    setQuoteError("");
    setConfirmedSwap(null);
  };

  // ── Props for the two amount panels ───────────────────────────────────────
  const payPanelProps = {
    isNativeEth: isPayEth,
    symbol: isTokenToEth ? tokenSymbol : "ETH",
    logoUrl: isTokenToEth ? tokenLogoUrl : null,
    value: payAmount,
    usdText: isTokenToEth ? tokenAmountUsdText : ethAmountUsdText,
    balanceLabel: isTokenToEth
      ? `${formatMaxBalance(tokenBalanceData?.value, tokenDecimals)} ${tokenSymbol}`
      : `${formatMaxBalance(ethBalanceData?.value, 18)} ETH`,
    isCalculatedSide: activeSide === SWAP_SIDE.RECEIVE,
    onChange: (nextValue) => {
      setActiveSide(SWAP_SIDE.PAY);
      setSwapError("");
      setQuoteError("");
      setConfirmedSwap(null);
      if (isTokenToEth) {
        setTokenAmount(nextValue);
        setEthAmount("");
      } else {
        setEthAmount(nextValue);
        setTokenAmount("");
      }
    },
    onFocusInput: () => setActiveSide(SWAP_SIDE.PAY),
    onMaxClick: () => applyMaxAmount(SWAP_SIDE.PAY),
    showMaxButton: true,
  };

  const receivePanelProps = {
    isNativeEth: isTokenToEth,
    symbol: receiveSymbol,
    logoUrl: isTokenToEth ? null : tokenLogoUrl,
    value: receiveAmount,
    usdText: isTokenToEth ? ethAmountUsdText : tokenAmountUsdText,
    balanceLabel: isTokenToEth
      ? `${formatMaxBalance(ethBalanceData?.value, 18)} ETH`
      : `${formatMaxBalance(tokenBalanceData?.value, tokenDecimals)} ${tokenSymbol}`,
    isCalculatedSide: activeSide === SWAP_SIDE.PAY,
    onChange: (nextValue) => {
      setActiveSide(SWAP_SIDE.RECEIVE);
      setSwapError("");
      setQuoteError("");
      setConfirmedSwap(null);
      if (isTokenToEth) {
        setEthAmount(nextValue);
        setTokenAmount("");
      } else {
        setTokenAmount(nextValue);
        setEthAmount("");
      }
    },
    onFocusInput: () => setActiveSide(SWAP_SIDE.RECEIVE),
    onMaxClick: () => applyMaxAmount(SWAP_SIDE.RECEIVE),
    showMaxButton: true,
  };

  // ── Primary button state ──────────────────────────────────────────────────
  // First matching condition wins. Actionable states (connect, switch network,
  // swap) carry an onClick; blocked states render disabled.
  let primaryAction = {
    label: "Enter an amount",
    variant: "disabled",
    onClick: null,
  };
  if (isSubmitting) {
    primaryAction = { label: "Swapping…", variant: "loading", onClick: null };
  } else if (!isConnected) {
    primaryAction = {
      label: "Connect wallet",
      variant: "ready",
      onClick: () => openConnectModal(true),
    };
  } else if (!isOnBaseNetwork) {
    primaryAction = {
      label: "Switch to Base",
      variant: "dangerClickable",
      onClick: switchToBaseNetwork,
    };
  } else if (isQuoteLoading) {
    primaryAction = {
      label: "Fetching best price…",
      variant: "loading",
      onClick: null,
    };
  } else if (quoteError && Number(activeAmount) > 0) {
    primaryAction = {
      label: "Quote unavailable",
      variant: "disabled",
      onClick: null,
    };
  } else if (!receiveAmount || Number(receiveAmount) <= 0) {
    primaryAction = {
      label: "Enter an amount",
      variant: "disabled",
      onClick: null,
    };
  } else if (
    priceImpactPercent !== null &&
    priceImpactPercent > MAX_PRICE_IMPACT
  ) {
    primaryAction = {
      label: "Price impact too high",
      variant: "danger",
      onClick: null,
    };
  } else if (hasInsufficientEth) {
    primaryAction = {
      label: "Insufficient ETH for gas",
      variant: "danger",
      onClick: null,
    };
  } else if (hasInsufficientToken) {
    primaryAction = {
      label: `Insufficient ${tokenSymbol}`,
      variant: "danger",
      onClick: null,
    };
  } else {
    primaryAction = {
      label: "Swap",
      variant: "ready",
      leadingIcon: "zap",
      onClick: () => setIsReviewModalOpen(true),
    };
  }

  // Empty state: no valid token contract is selected yet.
  if (!tokenContractAddress) {
    return (
      <div className="rounded-2xl border border-frame bg-card p-7 text-center shadow-card">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-line bg-inset text-accent">
          <LuArrowUpDown className="h-5 w-5" aria-hidden="true" />
        </div>
        <h2 className="font-display text-lg font-extrabold tracking-tight text-ink">
          Swap on Base
        </h2>
        <p className="mx-auto mt-1.5 max-w-[260px] text-[13px] leading-relaxed text-muted">
          Pick a Base token from the ticker or the Token Directory to preview a
          live swap quote.
        </p>
        <a
          href="#/directory"
          className="mt-4 inline-flex h-10 items-center justify-center rounded-lg border border-frame bg-card px-4 text-xs font-bold text-ink transition-colors hover:bg-inset"
        >
          Open Token Directory
        </a>
      </div>
    );
  }

  // Exchange rate expressed as: 1 unit of pay asset = N units of receive asset.
  const exchangeRate =
    payAmount && Number(payAmount) > 0
      ? Number(receiveAmount) / Number(payAmount)
      : null;
  const paySymbol = isTokenToEth ? tokenSymbol : "ETH";

  return (
    <>
      <div className="overflow-hidden rounded-2xl border border-frame bg-card shadow-card">
        <div className="p-4 sm:p-5">
          {/* Header: title + router badge + slippage settings shortcut */}
          <div className="mb-3.5 flex items-center justify-between gap-3 px-0.5">
            <div className="flex min-w-0 items-center gap-2">
              <h2 className="font-display text-lg font-extrabold tracking-tight text-ink">
                Swap
              </h2>
              <span className="rounded border border-line bg-inset px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-muted">
                1inch v6 · Base
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsSettingsModalOpen(true)}
              aria-label={`Open swap settings, slippage ${slippagePercent}%`}
              title="Swap settings"
              className="flex items-center gap-1.5 rounded-lg border border-line bg-card px-2.5 py-1.5 font-mono text-[11px] font-medium text-ink-soft transition-colors hover:border-frame hover:text-ink"
            >
              <LuSettings2 className="h-3.5 w-3.5" aria-hidden="true" />
              {slippagePercent}%
            </button>
          </div>

          {/* Wrong network warning with inline switch action */}
          {isConnected && !isOnBaseNetwork && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-negative/25 bg-negative-soft px-3.5 py-2.5">
              <span className="flex items-center gap-2 text-xs font-medium text-negative">
                <LuTriangleAlert
                  className="h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
                Wrong network — switch to Base
              </span>
              <button
                type="button"
                onClick={switchToBaseNetwork}
                className="shrink-0 rounded-md border border-negative/30 bg-card px-2.5 py-1 text-xs font-bold text-negative transition-colors hover:bg-inset"
              >
                Switch
              </button>
            </div>
          )}

          {/* Pay / flip / receive panels */}
          <div className="flex flex-col gap-1">
            <SwapAmountPanel
              label="You pay"
              {...payPanelProps}
              isQuoteLoading={isQuoteLoading}
              showBalance={isConnected}
            />
            <FlipDirectionButton onFlip={flipSwapDirection} />
            <SwapAmountPanel
              label="You receive"
              {...receivePanelProps}
              isQuoteLoading={isQuoteLoading}
              showBalance={isConnected}
            />
          </div>

          {/* Live quote details: exchange rate, slippage floor, price impact, fee */}
          {receiveAmount &&
            Number(receiveAmount) > 0 &&
            !isQuoteLoading && (
              <div className="mt-3">
                {exchangeRate !== null && Number.isFinite(exchangeRate) && (
                  <div className="mb-2 flex items-center justify-between gap-2 px-1 text-xs text-muted">
                    <span className="min-w-0 truncate">
                      1 {paySymbol}{" "}
                      <span className="mx-1 text-muted/70">=</span>
                      <span className="font-mono font-semibold text-ink">
                        {exchangeRate.toLocaleString(undefined, {
                          maximumSignificantDigits: 6,
                        })}{" "}
                        {receiveSymbol}
                      </span>
                    </span>
                    <span className="shrink-0 font-mono text-[11px] font-semibold text-accent">
                      via 1inch
                    </span>
                  </div>
                )}

                <div className="divide-y divide-line rounded-lg border border-line bg-inset px-4">
                  <DetailRow
                    label="Minimum received"
                    value={`${minimumReceivedDisplay} ${receiveSymbol}`}
                  />
                  {priceImpactPercent !== null && (
                    <DetailRow
                      label="Price impact"
                      value={`${priceImpactPercent.toFixed(2)}%`}
                      valueColor={priceImpactColor}
                    />
                  )}
                  <DetailRow
                    label="Network fee"
                    value={
                      estimatedNetworkFeeEth !== null
                        ? `~${estimatedNetworkFeeEth} ETH`
                        : "—"
                    }
                    valueColor="var(--color-muted)"
                  />
                </div>
              </div>
            )}

          {/* Actionable errors, high-impact warning, balance shortfalls */}
          {(swapError ||
            quoteError ||
            (priceImpactPercent !== null &&
              priceImpactPercent > HIGH_PRICE_IMPACT &&
              priceImpactPercent <= MAX_PRICE_IMPACT) ||
            hasInsufficientEth ||
            hasInsufficientToken) && (
            <div className="mt-3 flex flex-col gap-2">
              {swapError && (
                <InlineNotice variant="error">{swapError}</InlineNotice>
              )}
              {quoteError && !swapError && (
                <InlineNotice variant="warn">{quoteError}</InlineNotice>
              )}
              {priceImpactPercent !== null &&
                priceImpactPercent > HIGH_PRICE_IMPACT &&
                priceImpactPercent <= MAX_PRICE_IMPACT &&
                !swapError && (
                  <InlineNotice variant="warn">
                    High price impact ({priceImpactPercent.toFixed(2)}%) — you
                    may receive significantly less than expected.
                  </InlineNotice>
                )}
              {hasInsufficientEth && !swapError && (
                <InlineNotice variant="warn">
                  Need ~{requiredEthAmount.toFixed(6)} ETH including gas · you
                  have {ethBalance.toFixed(6)} ETH
                </InlineNotice>
              )}
              {hasInsufficientToken && !swapError && (
                <InlineNotice variant="warn">
                  Insufficient {tokenSymbol} · need {tokenAmount}, you have{" "}
                  {tokenBalance.toFixed(6)}
                </InlineNotice>
              )}
            </div>
          )}

          {/* Approval primer: shown before the CTA so the first approval is
              never a surprise when selling a token for the first time. */}
          <div className="mt-3 flex items-start gap-2.5 rounded-lg border border-brand/20 bg-brand/[0.05] px-3.5 py-2.5">
            <LuInfo
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent"
              aria-hidden="true"
            />
            <p className="text-[11px] leading-relaxed text-ink-soft">
              Selling a token for the first time? Your wallet asks you to
              approve 1inch&apos;s router to spend it. Chainiva never holds your
              funds.
            </p>
          </div>

          {/* Primary action button (connect / switch network / review / blocked) */}
          <div className="mt-3">
            <SwapActionButton
              variant={primaryAction.variant}
              label={primaryAction.label}
              onClick={primaryAction.onClick}
              leadingIcon={primaryAction.leadingIcon}
            />
          </div>

          {/* Post-swap confirmation with explorer link */}
          {confirmedSwap && (
            <div className="mt-3">
              <InlineNotice variant="success">
                <p className="font-semibold">Swap confirmed</p>
                <p className="mt-0.5 text-positive/85">
                  {confirmedSwap.summary}
                </p>
                <a
                  href={explorer.tx(confirmedSwap.hash)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex items-center gap-1 font-semibold text-positive underline underline-offset-2 transition-colors hover:text-positive/80"
                >
                  View on BaseScan
                  <LuExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </InlineNotice>
            </div>
          )}

          <p className="mt-3 text-center font-mono text-[11px] text-muted">
            Powered by 1inch · Base
          </p>
        </div>
      </div>

      {/* Mounted only while open so the review always shows current quote data. */}
      {isReviewModalOpen && (
        <SwapReviewModal
          onClose={() => {
            if (!isSubmitting) setIsReviewModalOpen(false);
          }}
          onConfirm={submitSwap}
          isSubmitting={isSubmitting}
          swapSummary={{
            payAmount,
            paySymbol,
            receiveAmount,
            receiveSymbol,
            minimumReceived: minimumReceivedDisplay,
            slippagePercent,
            priceImpactPercent,
            networkFeeEth: estimatedNetworkFeeEth,
          }}
        />
      )}

      {isSettingsModalOpen && (
        <SlippageSettingsModal
          onClose={() => setIsSettingsModalOpen(false)}
          slippagePercent={slippagePercent}
          onSlippageChange={setSlippagePercent}
        />
      )}
    </>
  );
}
