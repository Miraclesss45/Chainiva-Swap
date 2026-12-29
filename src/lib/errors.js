// Stable error codes shared by API clients, hooks, and UI components. The API
// returns these codes in error responses; client code maps them to user-facing
// copy so raw provider/RPC messages never surface directly.
export const ErrorCodes = {
  INVALID_ADDRESS: "INVALID_ADDRESS",
  NOT_CONFIGURED: "NOT_CONFIGURED",
  PROVIDER_AUTH: "PROVIDER_AUTH",
  PROVIDER_ERROR: "PROVIDER_ERROR",
  RATE_LIMIT: "RATE_LIMIT",
  TOKEN_NOT_FOUND: "TOKEN_NOT_FOUND",
  TIMEOUT: "TIMEOUT",
  NETWORK: "NETWORK",
  QUOTE_FAILED: "QUOTE_FAILED",
  INVALID_SWAP_TX: "INVALID_SWAP_TX",
  UNSAFE_TARGET: "UNSAFE_TARGET",
  SIMULATION_FAILED: "SIMULATION_FAILED",
  APPROVAL_FAILED: "APPROVAL_FAILED",
  USER_REJECTED: "USER_REJECTED",
  SLIPPAGE: "SLIPPAGE",
  TX_REVERTED: "TX_REVERTED",
  UNKNOWN: "UNKNOWN",
};

/**
 * Error type that carries one of the ErrorCodes above (and optional metadata
 * such as the HTTP status). Anything else is treated as an unexpected error.
 */
export class AppError extends Error {
  constructor(code, message, metadata = {}) {
    super(message);
    this.name = "AppError";
    this.code = code;
    Object.assign(this, metadata);
  }
}

/** Maps a token lookup failure to copy that is safe to show in the UI. */
export function getTokenLookupErrorMessage(error) {
  switch (error?.code) {
    case ErrorCodes.INVALID_ADDRESS:
      return error.message || "Enter a valid 0x… ERC-20 contract address.";
    case ErrorCodes.NOT_CONFIGURED:
      return "Token lookup is not configured yet. Add MORALIS_API_KEY to the server environment.";
    case ErrorCodes.PROVIDER_AUTH:
      return "Token data provider rejected the request. Check the server's Moralis API key, plan and quota.";
    case ErrorCodes.RATE_LIMIT:
      return "Rate limit reached. Please wait a moment and try again.";
    case ErrorCodes.TIMEOUT:
      return "The request timed out. Check your connection and try again.";
    case ErrorCodes.TOKEN_NOT_FOUND:
      return "Couldn't find an ERC-20 token at that address on Base.";
    case ErrorCodes.NETWORK:
      return "Couldn't reach the token service. Check your connection and try again.";
    default:
      return "Couldn't load token data right now. Please try again.";
  }
}

/**
 * Maps quote/wallet/transaction failures to user-facing copy. Handles both
 * our AppError codes and raw viem/wallet errors (which only expose message
 * text), so wallet rejections and revert reasons are translated consistently.
 */
export function getSwapErrorMessage(error) {
  if (error instanceof AppError) {
    switch (error.code) {
      case ErrorCodes.QUOTE_FAILED:
        return "Unable to fetch a quote right now. Check your connection and try again.";
      case ErrorCodes.NOT_CONFIGURED:
        return "The swap service is not configured yet. Add ONEINCH_API_KEY to the server environment.";
      case ErrorCodes.RATE_LIMIT:
        return "Rate limit reached. Please wait a moment and try again.";
      case ErrorCodes.PROVIDER_AUTH:
        return "The swap service rejected the request. Check the server's 1inch API key.";
      case ErrorCodes.UNSAFE_TARGET:
      case ErrorCodes.INVALID_SWAP_TX:
        return "The swap service returned an unexpected transaction. Swap blocked for your safety.";
      case ErrorCodes.SIMULATION_FAILED:
        return "This swap would fail on-chain. Refresh the quote and try again.";
      case ErrorCodes.TIMEOUT:
        return "Transaction timed out — check your wallet, it may still confirm.";
      case ErrorCodes.APPROVAL_FAILED:
        return "Token approval failed or was rejected.";
      case ErrorCodes.USER_REJECTED:
        return "Transaction rejected in your wallet.";
      case ErrorCodes.SLIPPAGE:
        return "Price moved past your slippage tolerance. Try increasing slippage.";
      case ErrorCodes.TX_REVERTED:
        return "Transaction reverted on-chain.";
      default:
        return error.message || "Swap failed. Please try again.";
    }
  }

  const rawMessage = error?.shortMessage || error?.message || "";
  if (/user rejected|rejected the request|denied transaction/i.test(rawMessage)) {
    return "Transaction rejected in your wallet.";
  }
  if (/slippage|INSUFFICIENT_OUTPUT/i.test(rawMessage)) {
    return "Price moved past your slippage tolerance. Try increasing slippage.";
  }
  if (/timeout/i.test(rawMessage)) {
    return "Transaction timed out — check your wallet, it may still confirm.";
  }
  if (/approval/i.test(rawMessage)) {
    return "Token approval failed or was rejected.";
  }
  if (/execution reverted|transaction reverted|reverted/i.test(rawMessage)) {
    return "Transaction reverted on-chain.";
  }
  return "Swap failed. Please try again.";
}
