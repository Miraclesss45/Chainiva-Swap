import { useState } from "react";
import SwapTokenBadge from "./SwapTokenBadge";
import { sanitizeDecimalInput } from "../../lib/format";

/**
 * One side of the swap form (pay or receive): amount input, USD estimate,
 * balance label, optional Max button, and the token badge.
 *
 * `isCalculatedSide` marks the field whose amount is filled in from the quote.
 * While a quote is loading, that field shows skeleton bars instead of a stale
 * number.
 */
export default function SwapAmountPanel({
  label,
  value,
  onChange,
  onFocusInput,
  isCalculatedSide,
  isQuoteLoading,
  isNativeEth,
  symbol,
  logoUrl,
  usdText,
  balanceLabel,
  showBalance,
  showMaxButton,
  onMaxClick,
}) {
  const [isFocused, setIsFocused] = useState(false);

  return (
    <div
      className={`rounded-lg border p-4 transition-colors duration-150 ${
        isFocused
          ? "border-brand bg-inset ring-2 ring-brand/15"
          : isCalculatedSide
            ? "border-line bg-inset/70"
            : "border-line bg-inset"
      }`}
    >
      <div className="mb-3 flex min-w-0 items-center justify-between gap-2">
        <span className="shrink-0 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
          {label}
        </span>
        {showBalance && (
          <div className="flex min-w-0 items-center gap-2">
            <span
              className="truncate font-mono text-[11px] text-muted tabular-nums"
              title={balanceLabel}
            >
              {balanceLabel}
            </span>
            {showMaxButton && onMaxClick && (
              <button
                type="button"
                onClick={onMaxClick}
                aria-label={`Use maximum ${symbol} balance`}
                className="shrink-0 rounded border border-frame bg-card px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wide text-ink transition-colors hover:bg-ink hover:text-on-ink active:scale-95"
              >
                Max
              </button>
            )}
          </div>
        )}
      </div>

      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          {isQuoteLoading && isCalculatedSide ? (
            <div className="mb-1.5 h-8 w-32 animate-pulse rounded-md bg-line sm:w-40" />
          ) : (
            <input
              type="text"
              inputMode="decimal"
              autoComplete="off"
              spellCheck="false"
              aria-label={`${label} amount`}
              value={value}
              placeholder="0"
              onChange={(event) =>
                onChange?.(sanitizeDecimalInput(event.target.value))
              }
              onFocus={() => {
                setIsFocused(true);
                onFocusInput?.();
              }}
              onBlur={() => setIsFocused(false)}
              className="w-full min-w-0 bg-transparent font-mono text-[26px] font-bold leading-none tracking-tight text-ink placeholder-muted/50 outline-none sm:text-[28px]"
            />
          )}
          <div className="mt-2 flex h-4 items-center">
            {isQuoteLoading && isCalculatedSide ? (
              <div className="h-3 w-16 animate-pulse rounded bg-line" />
            ) : usdText ? (
              <span className="font-mono text-xs text-muted tabular-nums">
                {usdText}
              </span>
            ) : value && Number(value) > 0 ? (
              <span className="font-mono text-xs text-muted">≈ $ —</span>
            ) : null}
          </div>
        </div>

        <SwapTokenBadge
          isNativeEth={isNativeEth}
          symbol={symbol}
          logoUrl={logoUrl}
        />
      </div>
    </div>
  );
}
