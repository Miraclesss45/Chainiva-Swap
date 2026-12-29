// src/components/Header.jsx
import { LuMoon, LuSun, LuTriangleAlert } from "react-icons/lu";
import Logo from "./Logo";
import WalletConnect from "./WalletConnect";

const NAV_ITEMS = [
  { id: "swap", label: "Swap Terminal", mobileLabel: "Swap" },
  { id: "directory", label: "Token Directory", mobileLabel: "Directory" },
  { id: "clusters", label: "Token Clusters", mobileLabel: "Clusters" },
  { id: "recent", label: "Recent Swaps", mobileLabel: "Recent" },
];

/** Theme toggle: shows the theme you would switch TO. */
function ThemeToggle({ theme, onToggleTheme }) {
  const isDark = theme === "dark";
  const Icon = isDark ? LuSun : LuMoon;
  const label = isDark ? "Light" : "Dark";

  return (
    <button
      type="button"
      onClick={onToggleTheme}
      aria-label={`Switch to ${label.toLowerCase()} theme`}
      title={`Switch to ${label.toLowerCase()} theme`}
      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-line bg-card px-2.5 text-xs font-semibold text-ink-soft transition-colors hover:border-frame hover:text-ink"
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

/**
 * Persistent top bar: brand, primary navigation (desktop row + compact mobile
 * row), Base network/ETH price pill, theme toggle, and wallet control.
 */
export default function Header({
  route,
  ethPriceUsd,
  isConnected,
  isOnBaseNetwork,
  chainName,
  theme,
  onToggleTheme,
}) {
  const formattedEthPrice =
    ethPriceUsd != null
      ? `$${ethPriceUsd.toLocaleString(undefined, {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}`
      : null;

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6">
        <a
          href="#/swap"
          aria-label="Chainiva Swap home"
          className="flex shrink-0 items-center gap-2.5"
        >
          <Logo className="h-8 w-8" />
          <span className="font-display text-[15px] font-extrabold tracking-tight text-ink">
            CHAINIVA
          </span>
          <span className="hidden rounded border border-line bg-card px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wider text-muted lg:inline">
            BASE
          </span>
        </a>

        <nav
          aria-label="Primary"
          className="ml-5 hidden h-full items-stretch gap-6 lg:flex"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = route === item.id;
            return (
              <a
                key={item.id}
                href={`#/${item.id}`}
                aria-current={isActive ? "page" : undefined}
                className={`flex items-center border-b-2 text-[13px] font-semibold transition-colors ${
                  isActive
                    ? "border-brand text-accent"
                    : "border-transparent text-ink-soft hover:text-ink"
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {isConnected && !isOnBaseNetwork ? (
            <div
              className="hidden items-center gap-1.5 rounded-lg border border-negative/30 bg-negative-soft px-2.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-negative md:flex"
              title="Connected wallet is on the wrong network"
            >
              <LuTriangleAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {chainName || "Wrong network"}
            </div>
          ) : (
            <div className="hidden items-center gap-2 rounded-lg border border-line bg-card px-2.5 py-1.5 font-mono text-[11px] text-ink-soft md:flex">
              <span className="font-semibold text-ink">BASE · 8453</span>
              {formattedEthPrice && (
                <>
                  <span className="h-3 w-px bg-line" aria-hidden="true" />
                  <span className="text-muted">ETH</span>
                  <span className="font-semibold text-ink tabular-nums">
                    {formattedEthPrice}
                  </span>
                </>
              )}
            </div>
          )}

          <ThemeToggle theme={theme} onToggleTheme={onToggleTheme} />
          <WalletConnect />
        </div>
      </div>

      {/* Compact navigation row for small screens */}
      <nav
        aria-label="Primary mobile"
        className="flex border-t border-line lg:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = route === item.id;
          return (
            <a
              key={item.id}
              href={`#/${item.id}`}
              aria-current={isActive ? "page" : undefined}
              className={`flex-1 whitespace-nowrap border-b-2 px-2 py-2.5 text-center text-xs font-semibold transition-colors ${
                isActive
                  ? "border-brand text-accent"
                  : "border-transparent text-ink-soft hover:text-ink"
              }`}
            >
              {item.mobileLabel ?? item.label}
            </a>
          );
        })}
      </nav>
    </header>
  );
}
