// Server-side API handlers shared by the Vite dev middleware and the
// production server. Provider API keys never leave this process.
//
// Token lookups combine up to three sources so a single provider outage does
// not erase the whole token profile: Moralis (metadata + USD price),
// DexScreener (pair market data + logo), and Base RPC (on-chain ERC-20
// name/symbol/decimals/totalSupply). Missing values stay null rather than
// being replaced with fabricated zeros.

import {
  createPublicClient,
  getAddress,
  hexToString,
  http,
  parseAbi,
} from "viem";
import { base as baseChain } from "viem/chains";
import { rawSupplyToNumber } from "../src/lib/format.js";
import { getListedToken } from "../src/config/tokens.js";
import { MAX_TRENDING_PAGE, TRENDING_CACHE_TTL_MS } from "../src/config/constants.js";

const MORALIS_CHAIN = "0x2105";
const API_TIMEOUT_MS = 10_000;
const TOKEN_CACHE_TTL_MS = 30_000;
const ETH_CACHE_TTL_MS = 30_000;
const MARKET_CACHE_TTL_MS = 30_000;
const MAX_MARKET_ADDRESSES = 30;
const BASE_PUBLIC_RPC = "https://mainnet.base.org";
const DEXSCREENER_OG_BASE = "https://cdn.dexscreener.com/token-images/og/base";
// DexScreener rejects requests without a browser-like user agent.
const DEXSCREENER_HEADERS = {
  accept: "application/json",
  "user-agent": "Mozilla/5.0 (compatible; ChainivaSwap/1.0)",
};

const ERC20_METADATA_ABI = parseAbi([
  "function name() view returns (string)",
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
  "function totalSupply() view returns (uint256)",
]);
// Some older ERC-20 contracts return bytes32 instead of string for name/symbol.
const ERC20_BYTES32_ABI = parseAbi([
  "function name() view returns (bytes32)",
  "function symbol() view returns (bytes32)",
]);

const tokenCache = new Map();
const ethPriceCache = new Map();
const marketCache = new Map();
const trendingCache = new Map();

const sendJson = (res, status, body, cacheControl = "no-store") => {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", cacheControl);
  res.end(JSON.stringify(body));
};

const getFresh = (cache, key) => {
  const entry = cache.get(key);
  if (!entry) return null;
  if (entry.expires <= Date.now()) {
    cache.delete(key);
    return null;
  }
  return entry.value;
};

const setFresh = (cache, key, value, ttl) => {
  if (cache.size > 200) {
    for (const [k, entry] of cache) {
      if (entry.expires <= Date.now()) cache.delete(k);
    }
  }
  cache.set(key, { value, expires: Date.now() + ttl });
};

const toFiniteNumber = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

/** Token-specific DexScreener OG image, used when pair info has no logo. */
const getDexLogo = (address) =>
  `${DEXSCREENER_OG_BASE}/${address.toLowerCase()}`;

async function upstreamJson(url, { headers, timeoutMs = API_TIMEOUT_MS } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { accept: "application/json", ...headers },
      signal: controller.signal,
    });
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
    if (!res.ok) {
      const err = new Error(
        data?.message ||
          data?.description ||
          `Upstream request failed (${res.status})`,
      );
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  } catch (err) {
    if (err?.name === "AbortError" || err?.name === "TimeoutError") {
      const timeoutError = new Error("Upstream request timed out");
      timeoutError.status = 504;
      throw timeoutError;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function mapProviderError(reason, providerLabel) {
  const status = reason?.status;
  if (status === 401 || status === 403) {
    return {
      status: 502,
      code: "PROVIDER_AUTH",
      error: `${providerLabel} rejected the request (check the server API key, plan and quota).`,
    };
  }
  if (status === 429) {
    return {
      status: 429,
      code: "RATE_LIMIT",
      error: `${providerLabel} rate limit reached. Please wait and try again.`,
    };
  }
  if (status === 504) {
    return {
      status: 504,
      code: "TIMEOUT",
      error: `${providerLabel} request timed out.`,
    };
  }
  return {
    status: 502,
    code: "PROVIDER_ERROR",
    error: `${providerLabel} request failed.`,
  };
}

function getRpcClient(config) {
  const rpcUrl = config.alchemyKey
    ? `https://base-mainnet.g.alchemy.com/v2/${encodeURIComponent(config.alchemyKey)}`
    : BASE_PUBLIC_RPC;
  return createPublicClient({
    chain: baseChain,
    transport: http(rpcUrl, { timeout: API_TIMEOUT_MS }),
  });
}

/** Reads an ERC-20 string field, retrying as bytes32 for non-standard tokens. */
async function readTokenStringField(client, address, functionName) {
  try {
    const value = await client.readContract({
      address,
      abi: ERC20_METADATA_ABI,
      functionName,
    });
    if (typeof value === "string" && value.trim()) return value.trim();
  } catch {
    // Try the legacy bytes32 return type below.
  }
  try {
    const encoded = await client.readContract({
      address,
      abi: ERC20_BYTES32_ABI,
      functionName,
    });
    if (typeof encoded === "string" && encoded.startsWith("0x")) {
      return hexToString(encoded).replace(/\0+$/g, "").trim() || null;
    }
  } catch {
    // Neither ABI variant worked.
  }
  return null;
}

/**
 * Reads on-chain ERC-20 identity and total supply directly from Base. Returns
 * null for any field whose call fails; callers keep their other data sources.
 */
async function fetchOnChainTokenMetadata(address, config) {
  try {
    const client = getRpcClient(config);
    const [name, symbol, decimalsResult, totalSupplyResult] =
      await Promise.allSettled([
        readTokenStringField(client, address, "name"),
        readTokenStringField(client, address, "symbol"),
        client.readContract({
          address,
          abi: ERC20_METADATA_ABI,
          functionName: "decimals",
        }),
        client.readContract({
          address,
          abi: ERC20_METADATA_ABI,
          functionName: "totalSupply",
        }),
      ]);

    const rawDecimals =
      decimalsResult.status === "fulfilled"
        ? Number(decimalsResult.value)
        : null;
    const decimals =
      Number.isInteger(rawDecimals) && rawDecimals >= 0 && rawDecimals <= 36
        ? rawDecimals
        : null;

    return {
      name: name.status === "fulfilled" ? name.value : null,
      symbol: symbol.status === "fulfilled" ? symbol.value : null,
      decimals,
      totalSupplyRaw:
        totalSupplyResult.status === "fulfilled"
          ? totalSupplyResult.value.toString()
          : null,
    };
  } catch (err) {
    console.warn("[api/token] on-chain metadata error:", err?.message);
    return null;
  }
}

/** Chooses the deepest Base pair, preferring pairs that include usable data. */
function pickBestPair(pairs) {
  return [...pairs].sort((a, b) => {
    const liqA = toFiniteNumber(a?.liquidity?.usd) || 0;
    const liqB = toFiniteNumber(b?.liquidity?.usd) || 0;
    if (liqB !== liqA) return liqB - liqA;
    const dataA = Number(toFiniteNumber(a?.priceUsd) > 0) +
      Number(Boolean(a?.priceChange?.h24));
    const dataB = Number(toFiniteNumber(b?.priceUsd) > 0) +
      Number(Boolean(b?.priceChange?.h24));
    return dataB - dataA;
  })[0];
}

/** Maps a DexScreener pair where the target token is the base asset. */
function fromBasePair(pair, address) {
  return {
    address,
    name: pair.baseToken?.name || null,
    symbol: pair.baseToken?.symbol || null,
    logo: pair.info?.imageUrl || getDexLogo(address),
    priceUsd: toFiniteNumber(pair.priceUsd),
    liquidityUsd: toFiniteNumber(pair.liquidity?.usd),
    marketCap: toFiniteNumber(pair.marketCap),
    fdv: toFiniteNumber(pair.fdv),
    change5m: toFiniteNumber(pair.priceChange?.m5),
    change1h: toFiniteNumber(pair.priceChange?.h1),
    change6h: toFiniteNumber(pair.priceChange?.h6),
    change24h: toFiniteNumber(pair.priceChange?.h24),
  };
}

/**
 * Maps a DexScreener pair where the target token is only the quote asset.
 * Pair-level price changes, market cap and FDV describe the base token, so
 * they are left null; the USD price is derived from base USD / priceNative.
 */
function fromQuotePair(pair, address) {
  const basePriceUsd = toFiniteNumber(pair.priceUsd);
  const priceNative = toFiniteNumber(pair.priceNative);
  return {
    address,
    name: pair.quoteToken?.name || null,
    symbol: pair.quoteToken?.symbol || null,
    logo: getDexLogo(address),
    priceUsd:
      basePriceUsd !== null &&
      basePriceUsd > 0 &&
      priceNative !== null &&
      priceNative > 0
        ? basePriceUsd / priceNative
        : null,
    liquidityUsd: toFiniteNumber(pair.liquidity?.usd),
    marketCap: null,
    fdv: null,
    change5m: null,
    change1h: null,
    change6h: null,
    change24h: null,
  };
}

/** Builds a normalized DexScreener snapshot for one Base token address. */
function selectDexTokenData(pairList, address) {
  const target = address.toLowerCase();
  const basePairs = pairList.filter(
    (pair) =>
      pair?.chainId === "base" &&
      pair?.baseToken?.address?.toLowerCase() === target &&
      (toFiniteNumber(pair?.liquidity?.usd) || 0) > 0,
  );
  const bestBase = pickBestPair(basePairs);
  if (bestBase) return fromBasePair(bestBase, address);

  const quotePairs = pairList.filter(
    (pair) =>
      pair?.chainId === "base" &&
      pair?.quoteToken?.address?.toLowerCase() === target &&
      (toFiniteNumber(pair?.liquidity?.usd) || 0) > 0,
  );
  const bestQuote = pickBestPair(quotePairs);
  return bestQuote ? fromQuotePair(bestQuote, address) : null;
}

async function handleToken(res, url, config) {
  const rawAddress = (url.searchParams.get("address") || "").trim();
  if (!/^0x[a-fA-F0-9]{40}$/.test(rawAddress)) {
    return sendJson(res, 400, {
      code: "INVALID_ADDRESS",
      error: "Enter a valid 0x… ERC-20 contract address.",
    });
  }

  let checksummed;
  try {
    checksummed = getAddress(rawAddress);
  } catch {
    return sendJson(res, 400, {
      code: "INVALID_ADDRESS",
      error: "That doesn't look like a valid address.",
    });
  }

  const cacheKey = `token:${checksummed.toLowerCase()}`;
  const cached = getFresh(tokenCache, cacheKey);
  if (cached) return sendJson(res, 200, cached, "public, max-age=15");

  const moralisHeaders = config.moralisKey
    ? { "X-API-Key": config.moralisKey }
    : null;

  // Moralis is preferred when configured, but DexScreener + Base RPC can still
  // produce a complete token profile when the key is missing or its plan is
  // paused.
  const [metadataResult, priceResult, dexResult] = await Promise.allSettled([
    moralisHeaders
      ? upstreamJson(
          `https://deep-index.moralis.io/api/v2.2/erc20/metadata?chain=${MORALIS_CHAIN}&addresses=${checksummed}`,
          { headers: moralisHeaders },
        )
      : Promise.resolve(null),
    moralisHeaders
      ? upstreamJson(
          `https://deep-index.moralis.io/api/v2.2/erc20/${checksummed}/price?chain=${MORALIS_CHAIN}`,
          { headers: moralisHeaders },
        )
      : Promise.resolve(null),
    upstreamJson(
      `https://api.dexscreener.com/latest/dex/tokens/${checksummed}`,
      { headers: DEXSCREENER_HEADERS },
    ),
  ]);

  if (metadataResult.status === "rejected") {
    console.warn("[api/token] metadata error:", metadataResult.reason?.message);
  }

  const moralisMetadata =
    metadataResult.status === "fulfilled" &&
    Array.isArray(metadataResult.value)
      ? metadataResult.value[0]
      : null;
  const moralisPrice =
    priceResult.status === "fulfilled"
      ? toFiniteNumber(priceResult.value?.usdPrice)
      : null;
  const dexData =
    dexResult.status === "fulfilled"
      ? selectDexTokenData(dexResult.value?.pairs || [], checksummed)
      : null;
  const listed = getListedToken(checksummed);

  // Only hit the RPC when Moralis omitted a core identity/supply field (or
  // failed entirely). That keeps the common path fast while still filling
  // missing metadata from on-chain state.
  const hasCompleteMoralisMetadata = Boolean(
    moralisMetadata?.name &&
      moralisMetadata?.symbol &&
      moralisMetadata?.decimals !== undefined &&
      moralisMetadata?.decimals !== null &&
      moralisMetadata?.total_supply,
  );
  const onChain = hasCompleteMoralisMetadata
    ? null
    : await fetchOnChainTokenMetadata(checksummed, config);

  if (!moralisMetadata && !onChain && !listed && !dexData) {
    if (metadataResult.status === "rejected") {
      const mapped = mapProviderError(metadataResult.reason, "Moralis");
      return sendJson(res, mapped.status, {
        code: mapped.code,
        error: mapped.error,
      });
    }
    return sendJson(res, 404, {
      code: "TOKEN_NOT_FOUND",
      error: "Token not found on Base.",
    });
  }

  const decimals = Number(
    moralisMetadata?.decimals ??
      onChain?.decimals ??
      listed?.decimals ??
      18,
  );
  const totalSupplyRaw =
    moralisMetadata?.total_supply ?? onChain?.totalSupplyRaw ?? null;
  const totalSupply = totalSupplyRaw
    ? rawSupplyToNumber(totalSupplyRaw, decimals)
    : null;

  const price =
    moralisPrice !== null && moralisPrice > 0
      ? moralisPrice
      : dexData?.priceUsd !== null && dexData?.priceUsd > 0
        ? dexData.priceUsd
        : null;

  // DexScreener market cap can be cross-chain while on-chain totalSupply is
  // Base-only, so never let a derived circulating supply exceed totalSupply.
  const dexCirculatingSupply =
    dexData?.marketCap !== null &&
    dexData?.marketCap > 0 &&
    price !== null &&
    price > 0
      ? dexData.marketCap / price
      : null;
  const circulatingSupply = moralisMetadata?.circulating_supply
    ? rawSupplyToNumber(moralisMetadata.circulating_supply, decimals)
    : dexCirculatingSupply !== null &&
        (totalSupply === null || dexCirculatingSupply <= totalSupply)
      ? dexCirculatingSupply
      : totalSupply;

  // DexScreener's reported valuation is preferred; otherwise derive it from
  // on-chain supply and the resolved USD price.
  const fdv =
    dexData?.fdv ??
    (price !== null && totalSupply !== null ? totalSupply * price : null);
  const marketCap =
    dexData?.marketCap ??
    (price !== null && circulatingSupply !== null
      ? circulatingSupply * price
      : fdv);

  const token = {
    name:
      moralisMetadata?.name ||
      onChain?.name ||
      listed?.name ||
      dexData?.name ||
      "Unknown Token",
    symbol:
      moralisMetadata?.symbol ||
      onChain?.symbol ||
      listed?.symbol ||
      dexData?.symbol ||
      "???",
    address: checksummed,
    logo: moralisMetadata?.logo || dexData?.logo || null,
    dexLogo: dexData?.logo || null,
    priceUsd: price,
    liquidityUsd: dexData?.liquidityUsd ?? null,
    totalSupply,
    circulatingSupply,
    marketCap,
    fdv,
    decimals,
    change5m: dexData?.change5m ?? null,
    change1h: dexData?.change1h ?? null,
    change6h: dexData?.change6h ?? null,
    change24h: dexData?.change24h ?? null,
  };

  setFresh(tokenCache, cacheKey, token, TOKEN_CACHE_TTL_MS);
  return sendJson(res, 200, token, "public, max-age=15");
}

/**
 * Lightweight market snapshot for the ticker and token directory. Uses
 * DexScreener's multi-token endpoint (no Moralis dependency) and keeps the
 * deepest-liquidity Base pair for each requested token.
 */
async function handleMarket(res, url) {
  const requested = (url.searchParams.get("addresses") || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  if (requested.length === 0 || requested.length > MAX_MARKET_ADDRESSES) {
    return sendJson(res, 400, {
      code: "INVALID_ADDRESS",
      error: `Provide between 1 and ${MAX_MARKET_ADDRESSES} token addresses.`,
    });
  }

  const checksummed = [];
  for (const rawAddress of requested) {
    try {
      checksummed.push(getAddress(rawAddress));
    } catch {
      return sendJson(res, 400, {
        code: "INVALID_ADDRESS",
        error: "Enter valid 0x… ERC-20 contract addresses.",
      });
    }
  }

  const cacheKey = `market:${checksummed
    .map((address) => address.toLowerCase())
    .sort()
    .join(",")}`;
  const cached = getFresh(marketCache, cacheKey);
  if (cached) return sendJson(res, 200, cached, "public, max-age=15");

  let pairs;
  try {
    pairs = await upstreamJson(
      `https://api.dexscreener.com/tokens/v1/base/${checksummed.join(",")}`,
      { headers: DEXSCREENER_HEADERS },
    );
  } catch (err) {
    const mapped = mapProviderError(err, "DexScreener");
    return sendJson(res, mapped.status, {
      code: mapped.code,
      error: mapped.error,
    });
  }

  const pairList = Array.isArray(pairs) ? pairs : [];
  const bestByAddress = new Map();

  for (const address of checksummed) {
    const snapshot = selectDexTokenData(pairList, address);
    if (snapshot) bestByAddress.set(address.toLowerCase(), snapshot);
  }

  const payload = { tokens: Object.fromEntries(bestByAddress) };
  setFresh(marketCache, cacheKey, payload, MARKET_CACHE_TTL_MS);
  return sendJson(res, 200, payload, "public, max-age=15");
}

/**
 * Trending Base pools from GeckoTerminal, used to populate the directory
 * beyond the curated token list. Each pool contributes its base token with
 * live price, valuation, liquidity, volume, and price-change windows.
 */
async function handleTrending(res, url) {
  const rawPage = Number(url.searchParams.get("page") || "1");
  const page = Number.isInteger(rawPage) ? rawPage : 0;
  if (page < 1 || page > MAX_TRENDING_PAGE) {
    return sendJson(res, 400, {
      code: "INVALID_REQUEST",
      error: `Provide a page between 1 and ${MAX_TRENDING_PAGE}.`,
    });
  }

  const cacheKey = `trending:${page}`;
  const cached = getFresh(trendingCache, cacheKey);
  if (cached) return sendJson(res, 200, cached, "public, max-age=30");

  let payload;
  try {
    payload = await upstreamJson(
      `https://api.geckoterminal.com/api/v2/networks/base/trending_pools?include=base_token,quote_token&page=${page}`,
      { headers: DEXSCREENER_HEADERS },
    );
  } catch (err) {
    const mapped = mapProviderError(err, "GeckoTerminal");
    return sendJson(res, mapped.status, {
      code: mapped.code,
      error: mapped.error,
    });
  }

  const includedTokens = new Map();
  for (const item of Array.isArray(payload?.included) ? payload.included : []) {
    if (item?.type === "token" && item.attributes?.address) {
      includedTokens.set(item.id, item.attributes);
    }
  }

  const seen = new Set();
  const tokens = [];
  for (const pool of Array.isArray(payload?.data) ? payload.data : []) {
    const tokenId = pool?.relationships?.base_token?.data?.id;
    const poolAttributes = pool?.attributes || {};
    const tokenAttributes = includedTokens.get(tokenId) || null;
    const rawAddress =
      tokenAttributes?.address || String(tokenId || "").replace(/^base_/, "");

    let address;
    try {
      address = getAddress(rawAddress);
    } catch {
      continue;
    }

    const key = address.toLowerCase();
    if (seen.has(key)) continue;

    const priceUsd = toFiniteNumber(poolAttributes.base_token_price_usd);
    if (priceUsd === null || priceUsd <= 0) continue;
    seen.add(key);

    const changes = poolAttributes.price_change_percentage || {};
    tokens.push({
      address,
      name: tokenAttributes?.name || tokenAttributes?.symbol || "Unknown Token",
      symbol: tokenAttributes?.symbol || "???",
      decimals: Number(tokenAttributes?.decimals) || 18,
      logo: tokenAttributes?.image_url || getDexLogo(address),
      priceUsd,
      change5m: toFiniteNumber(changes.m5),
      change1h: toFiniteNumber(changes.h1),
      change6h: toFiniteNumber(changes.h6),
      change24h: toFiniteNumber(changes.h24),
      liquidityUsd: toFiniteNumber(poolAttributes.reserve_in_usd),
      volume24hUsd: toFiniteNumber(poolAttributes.volume_usd?.h24),
      marketCap: toFiniteNumber(poolAttributes.market_cap_usd),
      fdv: toFiniteNumber(poolAttributes.fdv_usd),
    });
  }

  const result = { tokens, page };
  setFresh(trendingCache, cacheKey, result, TRENDING_CACHE_TTL_MS);
  return sendJson(res, 200, result, "public, max-age=30");
}

async function handleEthPrice(res) {
  const cached = getFresh(ethPriceCache, "eth");
  if (cached) return sendJson(res, 200, cached, "public, max-age=15");

  const data = await upstreamJson(
    "https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd",
  );
  const price = Number(data?.ethereum?.usd);
  if (!Number.isFinite(price) || price <= 0) {
    return sendJson(res, 502, {
      code: "PROVIDER_ERROR",
      error: "Invalid ETH price response.",
    });
  }
  const payload = { usd: price };
  setFresh(ethPriceCache, "eth", payload, ETH_CACHE_TTL_MS);
  return sendJson(res, 200, payload, "public, max-age=15");
}

async function handleOneInch(res, url, config) {
  if (!config.oneInchKey) {
    return sendJson(res, 503, {
      code: "NOT_CONFIGURED",
      error: "Swap service is not configured. Set ONEINCH_API_KEY on the server.",
    });
  }

  const prefix = "/api/1inch/";
  const rest = url.pathname.slice(prefix.length);
  if (!rest.startsWith("swap/") || rest.includes("..")) {
    return sendJson(res, 400, {
      code: "INVALID_REQUEST",
      error: "Unsupported 1inch endpoint.",
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  try {
    const upstream = await fetch(`https://api.1inch.dev/${rest}${url.search}`, {
      headers: {
        accept: "application/json",
        Authorization: `Bearer ${config.oneInchKey}`,
      },
      signal: controller.signal,
    });
    const text = await upstream.text();
    res.statusCode = upstream.status;
    res.setHeader(
      "Content-Type",
      upstream.headers.get("content-type") ||
        "application/json; charset=utf-8",
    );
    res.setHeader("Cache-Control", "no-store");
    res.end(text);
  } catch (err) {
    if (err?.name === "AbortError" || err?.name === "TimeoutError") {
      return sendJson(res, 504, {
        code: "TIMEOUT",
        error: "Swap service timed out.",
      });
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Handles any request whose path starts with /api/. Returns true when the
 * request was handled, false otherwise.
 */
export async function handleApi(req, res, config = {}) {
  const url = new URL(req.url || "/", "http://localhost");
  if (!url.pathname.startsWith("/api/")) return false;

  if (req.method !== "GET") {
    sendJson(res, 405, {
      code: "METHOD_NOT_ALLOWED",
      error: "Method not allowed.",
    });
    return true;
  }

  try {
    if (url.pathname === "/api/health") {
      return sendJson(res, 200, {
        ok: true,
        configured: {
          moralis: Boolean(config.moralisKey),
          oneInch: Boolean(config.oneInchKey),
        },
      });
    }
    if (url.pathname === "/api/token") {
      await handleToken(res, url, config);
      return true;
    }
    if (url.pathname === "/api/market") {
      await handleMarket(res, url);
      return true;
    }
    if (url.pathname === "/api/trending") {
      await handleTrending(res, url);
      return true;
    }
    if (url.pathname === "/api/eth-price") {
      await handleEthPrice(res);
      return true;
    }
    if (url.pathname.startsWith("/api/1inch/")) {
      await handleOneInch(res, url, config);
      return true;
    }
    sendJson(res, 404, { code: "NOT_FOUND", error: "Not found." });
    return true;
  } catch (err) {
    console.error("[api]", err?.message || err);
    if (!res.headersSent) {
      sendJson(res, 502, {
        code: "PROVIDER_ERROR",
        error: "Upstream request failed.",
      });
    } else {
      res.end();
    }
    return true;
  }
}
