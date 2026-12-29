import TokenAvatar from "../TokenAvatar";

// Inline wallet-style ETH icon used in the token selector badge.
const ETH_LOGO_DATA_URI =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Ccircle cx='16' cy='16' r='16' fill='%23627EEA'/%3E%3Cg fill='%23FFF' fill-rule='nonzero'%3E%3Cpath fill-opacity='.602' d='M16.498 4v8.87l7.497 3.35z'/%3E%3Cpath d='M16.498 4L9 16.22l7.498-3.35z'/%3E%3Cpath fill-opacity='.602' d='M16.498 21.968v6.027L24 17.616z'/%3E%3Cpath d='M16.498 27.995v-6.028L9 17.616z'/%3E%3Cpath fill-opacity='.2' d='M16.498 20.573l7.497-4.353-7.497-3.348z'/%3E%3Cpath fill-opacity='.602' d='M9 16.22l7.498 4.353v-7.701z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E";

/**
 * Token selector pill showing a logo (or a two-letter monogram fallback) next
 * to the symbol.
 */
export default function SwapTokenBadge({ isNativeEth, symbol, logoUrl }) {
  const label = isNativeEth ? "ETH" : symbol || "TOKEN";
  const resolvedLogoUrl = isNativeEth ? ETH_LOGO_DATA_URI : logoUrl;

  return (
    <div className="flex shrink-0 select-none items-center gap-2 rounded-full border border-line bg-card py-1 pl-1 pr-3">
      <TokenAvatar
        symbol={isNativeEth ? "Ξ" : label}
        logoUrl={resolvedLogoUrl}
        tint={isNativeEth ? "#627EEA" : undefined}
        className="h-6 w-6"
      />
      <span className="text-sm font-bold tracking-tight text-ink">{label}</span>
    </div>
  );
}
