// Shared merge of the curated Base token list with the two live market feeds
// (DexScreener via /api/market and GeckoTerminal via /api/trending). Both the
// Token Directory and Live Market Clusters consume these rows so they always
// show the same symbols, metadata, and prices.

import { LISTED_TOKENS } from "../config/tokens";

const TRENDING_TINT_PALETTE = [
  "#2563EB",
  "#7C3AED",
  "#0EA5E9",
  "#0D9488",
  "#B45309",
  "#DB2777",
  "#16A34A",
];

/** Stable monogram background color for a trending token without a logo. */
function tintForAddress(address) {
  const index = [...address].reduce(
    (sum, char) => sum + char.charCodeAt(0),
    0,
  );
  return TRENDING_TINT_PALETTE[index % TRENDING_TINT_PALETTE.length];
}

const LIVE_FIELDS = [
  "logo",
  "priceUsd",
  "change5m",
  "change1h",
  "change6h",
  "change24h",
  "liquidityUsd",
  "volume24hUsd",
  "marketCap",
  "fdv",
];

/** Picks the first non-null live value for each field from the given sources. */
function mergeLiveFields(target, sources) {
  for (const field of LIVE_FIELDS) {
    const value = sources.find(
      (source) => source?.[field] !== null && source?.[field] !== undefined,
    )?.[field];
    target[field] = value ?? null;
  }
  return target;
}

/**
 * Curated tokens come first, keeping their names, categories and verified
 * marks; trending-only tokens are appended with category TRENDING and
 * verified: false. Duplicates are resolved by lowercase contract address.
 * Missing live values stay null instead of being replaced with zeros.
 */
export function buildBaseTokenRows(marketTokens, trendingTokens = []) {
  const trendingByAddress = new Map(
    trendingTokens.map((token) => [token.address.toLowerCase(), token]),
  );
  const seen = new Set();

  const rows = LISTED_TOKENS.map((token) => {
    const key = token.address.toLowerCase();
    seen.add(key);
    const base = { ...token };
    return mergeLiveFields(base, [
      marketTokens?.[key],
      trendingByAddress.get(key),
    ]);
  });

  for (const token of trendingTokens) {
    const key = token.address.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const base = {
      address: token.address,
      name: token.name || "Unknown Token",
      symbol: token.symbol || "???",
      decimals: token.decimals,
      category: "TRENDING",
      verified: false,
      tint: tintForAddress(key),
    };
    rows.push(mergeLiveFields(base, [token]));
  }

  return rows;
}
