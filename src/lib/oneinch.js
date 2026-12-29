import { ALLOWED_SWAP_TARGETS, CHAIN } from "../config/chain";
import {
  API_TIMEOUT_MS,
  MAX_SLIPPAGE,
  MIN_SLIPPAGE,
  QUOTE_GAS_FALLBACK_UNITS,
  SWAP_DEADLINE_MINUTES,
} from "../config/constants";
import { AppError, ErrorCodes } from "./errors";

// 1inch requests go through our same-origin proxy so the API key stays on the
// server. In development the proxy is Vite middleware; in production it is
// server/index.js. Both forward to https://api.1inch.dev.
const ONEINCH_API_BASE = `/api/1inch/swap/v6.0/${CHAIN.oneInchChainId}`;

/** Clamps a user-entered slippage percentage into the supported range. */
function clampSlippagePercent(slippagePercent) {
  const parsed = Number(slippagePercent);
  const usable = Number.isFinite(parsed) ? parsed : MIN_SLIPPAGE;
  return Math.min(MAX_SLIPPAGE, Math.max(MIN_SLIPPAGE, usable));
}

/**
 * Performs a GET against the 1inch proxy with a timeout, combining any caller
 * AbortSignal (from the debounced quote effect) with the internal timeout.
 */
async function requestOneInch(path, queryParams, { signal } = {}) {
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
    const response = await fetch(
      `${ONEINCH_API_BASE}${path}?${queryParams}`,
      {
        signal: controller.signal,
        headers: { accept: "application/json" },
      },
    );
    const body = await response.json().catch(() => null);

    if (!response.ok || body?.error) {
      const message =
        body?.description ||
        body?.error ||
        `1inch request failed (${response.status})`;
      const code =
        response.status === 429
          ? ErrorCodes.RATE_LIMIT
          : response.status === 401 || response.status === 403
            ? ErrorCodes.PROVIDER_AUTH
            : ErrorCodes.QUOTE_FAILED;
      throw new AppError(code, message, { status: response.status });
    }
    return body;
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (didTimeout) {
      throw new AppError(ErrorCodes.TIMEOUT, "The quote request timed out.");
    }
    if (signal?.aborted) throw error;
    throw new AppError(ErrorCodes.NETWORK, "Could not reach the swap service.");
  } finally {
    clearTimeout(timeoutId);
    if (signal) signal.removeEventListener("abort", abortFromCaller);
  }
}

/**
 * Fetches an indicative quote for an exact input amount.
 * Returns the output amount in the destination token's smallest units and the
 * estimated gas limit in gas units (not ETH).
 */
export async function fetchOneInchQuote({
  srcToken,
  dstToken,
  amountWei,
  signal,
}) {
  const query = new URLSearchParams({
    src: srcToken,
    dst: dstToken,
    amount: amountWei.toString(),
    includeGas: "true",
  });
  const body = await requestOneInch("/quote", query, { signal });
  return {
    destinationAmountWei: body.dstAmount,
    estimatedGasUnits: body.gas ?? QUOTE_GAS_FALLBACK_UNITS,
  };
}

/**
 * Requests executable swap calldata from 1inch.
 *
 * `slippagePercent` is clamped before sending, and `deadline` is an absolute
 * Unix timestamp (seconds) so the transaction cannot be executed indefinitely
 * later. The returned transaction is intentionally NOT trusted here; callers
 * must run assertSafeSwapTransaction before approval/signing.
 */
export async function fetchOneInchSwap({
  srcToken,
  dstToken,
  amountWei,
  fromAddress,
  slippagePercent,
  deadlineMinutes = SWAP_DEADLINE_MINUTES,
  signal,
}) {
  const deadlineSeconds =
    Math.floor(Date.now() / 1000) + deadlineMinutes * 60;
  const query = new URLSearchParams({
    src: srcToken,
    dst: dstToken,
    amount: amountWei.toString(),
    from: fromAddress,
    slippage: clampSlippagePercent(slippagePercent).toString(),
    origin: fromAddress,
    deadline: String(deadlineSeconds),
  });
  const body = await requestOneInch("/swap", query, { signal });
  if (!body?.tx?.to || !body?.tx?.data) {
    throw new AppError(
      ErrorCodes.INVALID_SWAP_TX,
      "Swap service returned an invalid transaction.",
    );
  }
  return body.tx;
}

/**
 * Validates an API-returned swap transaction before signing:
 * 1. the target contract must be an allowlisted router, and
 * 2. the native value attached must exactly match what the user is spending
 *    (0 for token -> ETH, the pay amount for ETH -> token).
 */
export function assertSafeSwapTransaction(
  tx,
  { expectedNativeValueWei = 0n } = {},
) {
  let target = "";
  try {
    target = String(tx.to).toLowerCase();
  } catch {
    target = "";
  }
  if (!ALLOWED_SWAP_TARGETS.has(target)) {
    throw new AppError(
      ErrorCodes.UNSAFE_TARGET,
      "Swap service returned an unexpected router address.",
    );
  }

  let nativeValueWei;
  try {
    nativeValueWei = BigInt(tx.value ?? "0");
  } catch {
    throw new AppError(
      ErrorCodes.INVALID_SWAP_TX,
      "Swap service returned an invalid value.",
    );
  }
  if (nativeValueWei !== expectedNativeValueWei) {
    throw new AppError(
      ErrorCodes.INVALID_SWAP_TX,
      "Swap transaction value does not match the amount being spent.",
    );
  }
}
