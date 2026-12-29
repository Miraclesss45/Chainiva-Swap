// src/components/WalletConnect.jsx
import { ConnectKitButton } from "connectkit";
import { useAccount } from "wagmi";
import { LuChevronDown, LuLoaderCircle, LuWallet } from "react-icons/lu";

/**
 * Header wallet control built on ConnectKit's headless button API. Renders
 * one of three states: connected (address/ENS + menu trigger), connecting
 * (disabled spinner), or disconnected (solid ink connect button).
 */
export default function WalletConnect() {
  const { address } = useAccount();

  // Two leading hex characters shown in the avatar badge.
  const walletInitials = address ? address.slice(2, 4).toUpperCase() : "??";
  // Fallback label when ConnectKit cannot resolve an ENS name.
  const shortenedAddress = address
    ? `${address.slice(0, 6)}…${address.slice(-4)}`
    : null;

  return (
    <ConnectKitButton.Custom>
      {({
        isConnected,
        isConnecting,
        show: openWalletModal,
        truncatedAddress,
        ensName,
      }) => {
        if (isConnected) {
          return (
            <button
              type="button"
              onClick={openWalletModal}
              aria-label="Open wallet menu"
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-frame bg-card pl-1 pr-2.5 text-ink transition-colors hover:bg-inset"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-ink">
                <span className="font-mono text-[10px] font-bold text-on-ink">
                  {walletInitials}
                </span>
              </span>
              <span className="max-w-[92px] truncate font-mono text-xs font-semibold tabular-nums sm:max-w-[130px]">
                {ensName ?? truncatedAddress ?? shortenedAddress}
              </span>
              <LuChevronDown
                className="h-3.5 w-3.5 shrink-0 text-muted"
                aria-hidden="true"
              />
            </button>
          );
        }

        if (isConnecting) {
          return (
            <button
              type="button"
              disabled
              className="inline-flex h-9 cursor-not-allowed items-center gap-2 rounded-lg border border-line bg-card px-3 text-xs font-semibold text-muted select-none"
            >
              <LuLoaderCircle
                className="h-3.5 w-3.5 shrink-0 animate-spin"
                aria-hidden="true"
              />
              <span className="hidden xs:inline">Connecting…</span>
              <span className="xs:hidden">…</span>
            </button>
          );
        }

        return (
          <button
            type="button"
            onClick={openWalletModal}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-ink px-3.5 text-xs font-bold text-on-ink transition-opacity hover:opacity-90 active:scale-[0.98]"
          >
            <LuWallet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Connect wallet</span>
            <span className="sm:hidden">Connect</span>
          </button>
        );
      }}
    </ConnectKitButton.Custom>
  );
}
