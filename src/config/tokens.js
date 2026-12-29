// Curated Base token directory used by the ticker, the directory table, and
// the "verified" badge. `verified` means the contract is on Chainiva's
// curated list — it is not an on-chain audit or a guarantee of safety.

export const LISTED_TOKENS = [
  {
    symbol: "USDC",
    name: "USD Coin",
    address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
    decimals: 6,
    category: "STABLE",
    verified: true,
    tint: "#2563EB",
  },
  {
    symbol: "WETH",
    name: "Wrapped Ether",
    address: "0x4200000000000000000000000000000000000006",
    decimals: 18,
    category: "DEFI",
    verified: true,
    tint: "#627EEA",
  },
  {
    symbol: "AERO",
    name: "Aerodrome Finance",
    address: "0x940181a94A35A4569E4529A3CDfB74e38FD98631",
    decimals: 18,
    category: "DEFI",
    verified: true,
    tint: "#0EA5E9",
  },
  {
    symbol: "DEGEN",
    name: "Degen",
    address: "0x4ed4E862860beD51a9570b96d89aF5E1B0Efefed",
    decimals: 18,
    category: "MEME",
    verified: true,
    tint: "#7C3AED",
  },
  {
    symbol: "BRETT",
    name: "Brett",
    address: "0x532f27101965dd16442E59d40670FaF5eBB142E4",
    decimals: 18,
    category: "MEME",
    verified: true,
    tint: "#0F766E",
  },
  {
    symbol: "VIRTUAL",
    name: "Virtuals Protocol",
    address: "0x0b3e328455c4059EEb9e3f84b5543F74E24e7E1b",
    decimals: 18,
    category: "AI",
    verified: true,
    tint: "#0D9488",
  },
  {
    symbol: "WELL",
    name: "Moonwell",
    address: "0xA88594D404727625A9437C3f886C7643872296AE",
    decimals: 18,
    category: "DEFI",
    verified: true,
    tint: "#16A34A",
  },
  {
    symbol: "TOSHI",
    name: "Toshi",
    address: "0xAC1Bd2486aAf3B5C0fc3Fd868558b082a531B2B4",
    decimals: 18,
    category: "MEME",
    verified: false,
    tint: "#B45309",
  },
];

export const DIRECTORY_CATEGORIES = [
  "ALL",
  "DEFI",
  "MEME",
  "STABLE",
  "AI",
  "TRENDING",
];

export const DIRECTORY_ADDRESSES = LISTED_TOKENS.map((token) => token.address);

// Ticker order follows the "Popular on Base" strip in the design.
const TICKER_SYMBOLS = ["DEGEN", "USDC", "BRETT", "AERO", "TOSHI"];
export const TICKER_TOKENS = TICKER_SYMBOLS.map((symbol) =>
  LISTED_TOKENS.find((token) => token.symbol === symbol),
).filter(Boolean);

export const DEFAULT_STAGED_SYMBOL = "DEGEN";

const LISTED_BY_ADDRESS = new Map(
  LISTED_TOKENS.map((token) => [token.address.toLowerCase(), token]),
);

/** Returns the curated directory entry for an address, or null. */
export function getListedToken(address) {
  if (!address) return null;
  return LISTED_BY_ADDRESS.get(String(address).toLowerCase()) ?? null;
}

/** True when the address is on Chainiva's curated, verified token list. */
export function isVerifiedToken(address) {
  return Boolean(getListedToken(address)?.verified);
}

/**
 * Builds a token-shaped object from the curated directory entry plus live
 * DexScreener market data. Used as an immediate placeholder while the full
 * Moralis lookup is loading (or if that lookup fails).
 *
 * DexScreener does not report raw supply, so total/circulating supply are
 * derived from its reported FDV and market cap divided by the USD price.
 * Those stay null when any input is missing rather than being guessed.
 */
export function buildListedFallbackToken(listed, marketToken) {
  if (!listed) return null;
  const price = Number(marketToken?.priceUsd) || null;
  const deriveSupply = (valuation) =>
    price !== null && price > 0 && valuation > 0 ? valuation / price : null;
  const totalSupply = deriveSupply(Number(marketToken?.fdv));
  const marketCapDerivedSupply = deriveSupply(Number(marketToken?.marketCap));
  const circulatingSupply =
    marketCapDerivedSupply !== null &&
    (totalSupply === null || marketCapDerivedSupply <= totalSupply)
      ? marketCapDerivedSupply
      : totalSupply;

  return {
    name: listed.name || marketToken?.name || "Unknown Token",
    symbol: listed.symbol,
    address: listed.address,
    logo: marketToken?.logo || null,
    dexLogo: marketToken?.logo || null,
    priceUsd: price,
    liquidityUsd: marketToken?.liquidityUsd ?? null,
    totalSupply,
    circulatingSupply,
    marketCap: marketToken?.marketCap ?? null,
    fdv: marketToken?.fdv ?? null,
    decimals: listed.decimals,
    change5m: marketToken?.change5m ?? null,
    change1h: marketToken?.change1h ?? null,
    change6h: marketToken?.change6h ?? null,
    change24h: marketToken?.change24h ?? null,
  };
}
