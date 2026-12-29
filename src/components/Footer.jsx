// src/components/Footer.jsx
import Logo from "./Logo";

const FOOTER_LINKS = [
  { href: "#/swap", label: "Swap Terminal" },
  { href: "#/directory", label: "Token Directory" },
  { href: "#/recent", label: "Recent Swaps" },
  { href: "#/risk", label: "Risk disclosure" },
];

/**
 * Global footer: brand statement on the left, real destinations and a data
 * source credit on the right. Stacks vertically on small screens.
 */
export default function Footer() {
  return (
    <footer className="mt-14 border-t border-line bg-canvas-deep">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-start md:justify-between md:gap-10">
        <div className="max-w-sm">
          <div className="flex items-center gap-2.5">
            <Logo className="h-7 w-7" />
            <span className="font-display text-sm font-extrabold tracking-tight text-ink">
              CHAINIVA
            </span>
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
              SWAP
            </span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            Non-custodial ETH ↔ token swaps on Base. Quotes are routed through
            1inch; your wallet keeps custody of your funds at every step.
          </p>
        </div>

        <div className="flex flex-col gap-3 md:items-end">
          <nav
            aria-label="Footer"
            className="flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-ink-soft md:justify-end"
          >
            {FOOTER_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="underline-offset-4 transition-colors hover:text-ink hover:underline"
              >
                {link.label}
              </a>
            ))}
          </nav>
          <p className="font-mono text-[10px] uppercase leading-relaxed tracking-[0.1em] text-muted md:text-right">
            Base (8453) · Non-custodial
            <br />
            Data: Moralis, DexScreener, 1inch, CoinGecko
          </p>
        </div>
      </div>
    </footer>
  );
}
