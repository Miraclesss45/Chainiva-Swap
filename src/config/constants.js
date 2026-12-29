// Shared timing, limits, and safety thresholds. Keeping these in one module
// prevents magic numbers from drifting between components and API helpers.

// Data fetching / caching
export const API_TIMEOUT_MS = 10_000;
export const TOKEN_CACHE_TTL_MS = 30_000;
export const ETH_PRICE_REFETCH_MS = 60_000;
export const BALANCE_REFETCH_MS = 30_000;
export const BALANCE_STALE_TIME_MS = 15_000;
export const BALANCE_GC_TIME_MS = 60_000;

// Token directory trending feed
export const MAX_TRENDING_PAGE = 5;
export const TRENDING_CACHE_TTL_MS = 60_000;

// Quote fetching
export const QUOTE_DEBOUNCE_MS = 600;
export const QUOTE_GAS_FALLBACK_UNITS = 250_000;

// Gas. The fallback fee is used only when the quote/transaction payload does
// not include a usable gas estimate.
export const GAS_FALLBACK_ETH = 0.0002;
// Reject absurd network-fee estimates instead of showing them in the UI.
export const MAX_REASONABLE_NETWORK_FEE_ETH = 0.01;
// Applied to ETH balance checks and max-ETH calculations so gas is covered.
export const ETH_GAS_RESERVE_MULTIPLIER = 1.2;
// Keep at least this much ETH available for gas when filling a max amount.
export const MIN_ETH_GAS_RESERVE = 0.0001;
// Applied to the predicted gas limit before sending the swap transaction.
export const SWAP_GAS_LIMIT_MULTIPLIER = 1.25;
// Used only when 1inch returns no gas limit for executable calldata.
export const SWAP_GAS_LIMIT_FALLBACK = 300_000;
// Used as an EIP-1559 fallback when the transaction/block omits gasPrice.
export const FALLBACK_GAS_PRICE_WEI = 1_000_000_000n;

// Slippage tolerance, expressed as a percentage (0.5 = 0.5%).
export const DEFAULT_SLIPPAGE = 0.5;
export const MIN_SLIPPAGE = 0.01;
export const MAX_SLIPPAGE = 50;
export const HIGH_SLIPPAGE = 5;

// Price impact thresholds, expressed as a percentage of input value.
export const MODERATE_PRICE_IMPACT = 1;
export const HIGH_PRICE_IMPACT = 5;
export const MAX_PRICE_IMPACT = 15;

// Transactions
export const SWAP_DEADLINE_MINUTES = 20;
export const APPROVAL_RECEIPT_TIMEOUT_MS = 60_000;
export const TX_RECEIPT_TIMEOUT_MS = 120_000;
export const MAX_SWAP_HISTORY = 20;
