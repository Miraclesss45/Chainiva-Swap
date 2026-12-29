import { HIGH_PRICE_IMPACT, MODERATE_PRICE_IMPACT } from "../../config/constants";

// Price impact colors reference theme tokens so they follow light/dark mode.
const MODERATE_IMPACT_COLOR = "var(--color-warning)";
const HIGH_IMPACT_COLOR = "var(--color-negative)";
const LOW_IMPACT_COLOR = "var(--color-positive)";

/** Returns a display color for a price impact percentage (or undefined). */
export function getPriceImpactColor(priceImpactPercent) {
  if (priceImpactPercent === null) return undefined;
  if (priceImpactPercent > HIGH_PRICE_IMPACT) return HIGH_IMPACT_COLOR;
  if (priceImpactPercent > MODERATE_PRICE_IMPACT) return MODERATE_IMPACT_COLOR;
  return LOW_IMPACT_COLOR;
}
