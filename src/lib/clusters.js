// Live market clusters: transparent, threshold-based groupings computed from
// the same DexScreener + GeckoTerminal rows used by the Token Directory.
// Tokens with missing values never qualify for a metric-based cluster.

import {
  formatCompactUsd,
  formatPercentChange,
  getChangeTextClass,
} from "./format";

const MIN_GAIN_PCT = 2;
const MIN_LOSS_PCT = -2;
const MIN_DEEP_LIQUIDITY_USD = 250_000;
const MIN_FAST_MOVE_PCT = 1;

const sortDesc = (getValue) => (a, b) => {
  const left = getValue(a);
  const right = getValue(b);
  if (left === null && right === null) return 0;
  if (left === null) return 1;
  if (right === null) return -1;
  return right - left;
};

const sortAsc = (getValue) => (a, b) => {
  const left = getValue(a);
  const right = getValue(b);
  if (left === null && right === null) return 0;
  if (left === null) return 1;
  if (right === null) return -1;
  return left - right;
};

const maxShortMove = (token) => {
  const moves = [token.change5m, token.change1h].filter(
    (value) => typeof value === "number" && Number.isFinite(value),
  );
  return moves.length > 0
    ? Math.max(...moves.map((value) => Math.abs(value)))
    : null;
};

export const CLUSTER_DEFINITIONS = [
  {
    id: "gainers",
    title: "Top gainers",
    criterion: `24h change > +${MIN_GAIN_PCT}%`,
    description: "Strongest positive 24-hour price moves.",
    metricLabel: "24H",
    isMember: (token) =>
      token.change24h !== null && token.change24h > MIN_GAIN_PCT,
    sort: sortDesc((token) => token.change24h),
    formatMetric: (token) => formatPercentChange(token.change24h),
    metricClass: (token) => getChangeTextClass(token.change24h),
  },
  {
    id: "losers",
    title: "Top losers",
    criterion: `24h change < ${MIN_LOSS_PCT}%`,
    description: "Largest negative 24-hour price moves.",
    metricLabel: "24H",
    isMember: (token) =>
      token.change24h !== null && token.change24h < MIN_LOSS_PCT,
    sort: sortAsc((token) => token.change24h),
    formatMetric: (token) => formatPercentChange(token.change24h),
    metricClass: (token) => getChangeTextClass(token.change24h),
  },
  {
    id: "deep-liquidity",
    title: "Deep liquidity",
    criterion: `Liquidity ≥ ${formatCompactUsd(MIN_DEEP_LIQUIDITY_USD)}`,
    description: "Largest pools by reported USD liquidity.",
    metricLabel: "LIQ",
    isMember: (token) =>
      token.liquidityUsd !== null &&
      token.liquidityUsd >= MIN_DEEP_LIQUIDITY_USD,
    sort: sortDesc((token) => token.liquidityUsd),
    formatMetric: (token) => formatCompactUsd(token.liquidityUsd),
    metricClass: () => "text-ink",
  },
  {
    id: "fast-movers",
    title: "Fast movers",
    criterion: `5m or 1h move ≥ ±${MIN_FAST_MOVE_PCT}%`,
    description: "Short-term price movement in the latest windows.",
    metricLabel: "5M/1H",
    isMember: (token) => {
      const move = maxShortMove(token);
      return move !== null && move >= MIN_FAST_MOVE_PCT;
    },
    sort: sortDesc(maxShortMove),
    formatMetric: (token) =>
      formatPercentChange(
        Math.abs(token.change5m ?? 0) >= Math.abs(token.change1h ?? 0)
          ? token.change5m
          : token.change1h,
      ),
    metricClass: (token) =>
      getChangeTextClass(
        Math.abs(token.change5m ?? 0) >= Math.abs(token.change1h ?? 0)
          ? token.change5m
          : token.change1h,
      ),
  },
  {
    id: "trending",
    title: "Trending on Base",
    criterion: "GeckoTerminal trending pool feed",
    description: "Most actively traded tokens in the trending feed.",
    metricLabel: "VOL 24H",
    isMember: (token) => token.category === "TRENDING",
    sort: sortDesc((token) => token.volume24hUsd),
    formatMetric: (token) => formatCompactUsd(token.volume24hUsd),
    metricClass: () => "text-ink-soft",
  },
  {
    id: "curated",
    title: "Curated watchlist",
    criterion: "Chainiva curated list",
    description: "Verified directory tokens ranked by market cap.",
    metricLabel: "MCAP",
    isMember: (token) => token.verified === true,
    sort: sortDesc((token) => token.marketCap),
    formatMetric: (token) => formatCompactUsd(token.marketCap),
    metricClass: () => "text-ink-soft",
  },
];

/** Computes all live clusters from a merged Base token row list. */
export function buildTokenClusters(rows) {
  return CLUSTER_DEFINITIONS.map((definition) => ({
    ...definition,
    tokens: rows.filter(definition.isMember).sort(definition.sort),
  }));
}
