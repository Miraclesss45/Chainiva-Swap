import { formatUnits, parseEther, parseUnits } from "viem";

// ── Decimal input / output helpers ─────────────────────────────────────────

/** Removes trailing zeros (and a dangling decimal point) from a decimal string. */
export const trimTrailingZeros = (value) =>
  value.includes(".") ? value.replace(/\.?0+$/, "") : value;

/**
 * Formats a wei-denominated balance for display (up to `decimals` precision).
 * Uses integer math first so large balances never lose precision through
 * floating point; falls back to Number formatting only for non-integer input.
 */
export function formatMaxBalance(value, decimals = 18) {
  try {
    const wei = typeof value === "bigint" ? value : BigInt(value ?? 0);
    return trimTrailingZeros(formatUnits(wei, Number(decimals) || 18));
  } catch {
    const amount = Number(value);
    if (!Number.isFinite(amount) || amount === 0) return "0";
    const text = amount.toString();
    if (!text.includes("e")) return text;
    const exponent = Math.abs(Math.floor(Math.log10(Math.abs(amount))));
    return amount
      .toFixed(Math.min(exponent + 6, 18))
      .replace(/0+$/, "")
      .replace(/\.$/, "");
  }
}

/**
 * Formats a JS number with a fixed number of decimal places, then trims
 * trailing zeros. Used for calculated values such as minimum received.
 */
export const formatFixedDecimal = (value, maxDecimals = 20) => {
  if (!Number.isFinite(value) || value === 0) return "0";
  const digits = Number.isFinite(Number(maxDecimals))
    ? Math.min(100, Math.max(0, Math.trunc(Number(maxDecimals))))
    : 20;
  return trimTrailingZeros(value.toFixed(digits));
};

/** Keeps only the first `maxDecimals` digits after the decimal point. */
export const truncateDecimals = (value, maxDecimals) => {
  if (!value || !value.includes(".")) return value || "0";
  const [wholePart, fraction = ""] = value.split(".");
  return fraction.length > maxDecimals
    ? `${wholePart}.${fraction.slice(0, maxDecimals)}`
    : value;
};

/**
 * Normalizes user input/paste into a plain decimal string: strips grouping
 * commas and non-numeric characters, keeps a single decimal point, and prefixes
 * leading-dot values with "0".
 */
export const sanitizeDecimalInput = (input) => {
  let value = String(input ?? "")
    .replace(/,/g, "")
    .replace(/[^\d.]/g, "");
  const parts = value.split(".");
  if (parts.length > 2) value = `${parts[0]}.${parts.slice(1).join("")}`;
  if (value.startsWith(".")) value = `0${value}`;
  return value;
};

/**
 * Converts a raw integer supply string (e.g. Moralis `total_supply`) into a
 * human-readable number by dividing by 10^decimals. Used for market stats,
 * never for transaction amounts.
 */
export const rawSupplyToNumber = (rawSupply, decimals) => {
  if (!rawSupply || rawSupply === "0") return 0;
  try {
    return Number(formatUnits(BigInt(rawSupply), Number(decimals) || 18));
  } catch {
    return 0;
  }
};

// ── Safe parsers for form values ───────────────────────────────────────────

/** parseEther that returns 0n for empty/partial input instead of throwing. */
export function parseEtherOrZero(value) {
  try {
    if (value == null || String(value).trim() === "") return 0n;
    return parseEther(String(value).trim());
  } catch {
    return 0n;
  }
}

/** parseUnits that truncates to the token's decimals and returns 0n on error. */
export function parseUnitsOrZero(value, decimals) {
  try {
    if (value == null || String(value).trim() === "") return 0n;
    const tokenDecimals = Number(decimals) || 18;
    const normalized = truncateDecimals(String(value).trim(), tokenDecimals);
    if (!normalized || normalized === ".") return 0n;
    return parseUnits(normalized, tokenDecimals);
  } catch {
    return 0n;
  }
}

// ── Market data display formatters ─────────────────────────────────────────

/**
 * Abbreviates large numbers for compact UI tiles (1.23K / 4.56M / 7.89B /
 * 1.20T). Returns null for missing, non-positive, or invalid values.
 */
export function formatCompactNumber(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  if (amount >= 1e12) return `${(amount / 1e12).toFixed(2)}T`;
  if (amount >= 1e9) return `${(amount / 1e9).toFixed(2)}B`;
  if (amount >= 1e6) return `${(amount / 1e6).toFixed(2)}M`;
  if (amount >= 1e3) return `${(amount / 1e3).toFixed(2)}K`;
  if (amount >= 1) {
    return amount.toLocaleString(undefined, { maximumFractionDigits: 2 });
  }
  return amount.toPrecision(3);
}

/** Formats a USD value in compact form, or "—" when unavailable. */
export function formatCompactUsd(value) {
  const formatted = formatCompactNumber(value);
  return formatted ? `$${formatted}` : "—";
}

/** Formats a token supply in compact form, or "—" when unavailable. */
export function formatCompactCount(value) {
  return formatCompactNumber(value) ?? "—";
}

/**
 * Formats a percentage change with an explicit sign, e.g. "+0.42%" / "-2.18%".
 * Returns "—" for missing or non-numeric values instead of inventing a zero.
 */
export function formatPercentChange(value) {
  if (value === null || value === undefined) return "—";
  const percent = Number(value);
  if (!Number.isFinite(percent)) return "—";
  return `${percent > 0 ? "+" : ""}${percent.toFixed(2)}%`;
}

/** Returns "positive" | "negative" | "neutral" for a numeric change value. */
export function getChangeTone(value) {
  if (value === null || value === undefined) return "neutral";
  const percent = Number(value);
  if (!Number.isFinite(percent) || percent === 0) return "neutral";
  return percent > 0 ? "positive" : "negative";
}

/** Tailwind text color class matching a change value's tone. */
export function getChangeTextClass(value) {
  const tone = getChangeTone(value);
  if (tone === "positive") return "text-positive";
  if (tone === "negative") return "text-negative";
  return "text-muted";
}

/** Formats a token amount for previews (adapts precision to magnitude). */
export function formatTokenAmount(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return "0";
  if (amount >= 1000) {
    return amount.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  if (amount >= 1) {
    return amount.toLocaleString(undefined, { maximumFractionDigits: 4 });
  }
  return amount.toLocaleString(undefined, { maximumSignificantDigits: 5 });
}

/**
 * Formats a token price in USD. Sub-dollar prices keep enough significant
 * digits to stay readable; prices >= $1 use two decimal places.
 */
export function formatUsdPrice(value) {
  const price = Number(value);
  if (!Number.isFinite(price) || price <= 0) return "—";
  if (price < 1) {
    const decimals = price < 0.0001 ? 10 : price < 0.01 ? 8 : 6;
    return `$${trimTrailingZeros(price.toFixed(decimals))}`;
  }
  return `$${price.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
