# Chainiva Swap — Design Context & UI/UX Handoff Brief

> **Purpose of this document:** give a designer or UI/UX agent everything needed to (a) understand what Chainiva Swap is and must keep doing, (b) see what context the current design is missing, and (c) propose UI/UX improvements that make the product feel like a real, shipped, human-designed crypto product — not a generated template.
>
> **How to read it:** Sections 1–3 are facts and constraints (do not invent around them). Section 4 is a self-critique of the current build. Sections 5–8 are the missing context, the anti-"AI look" direction, and the checklist to validate proposals.

---

## 1. Product snapshot (facts)

| Item | Detail |
|---|---|
| Product | **Chainiva Swap** — a web app to look up Base tokens and swap ETH ↔ ERC-20 tokens on Base |
| Chain | **Base only** (chain id 8453). No Ethereum mainnet, no other L2s. |
| Swap model | **ETH ↔ selected token only.** No token-to-token swaps, no fiat on-ramp, no bridging. |
| Routing | **1inch Swap API v6** on Base. In dev, requests go through Vite proxy `/api/1inch`. In production the app calls `https://api.1inch.dev/swap/v6.0/8453` directly — **no production proxy exists yet** (likely CORS failure). |
| Token data | **Moralis** (token metadata, supply, market cap, FDV) + **DexScreener** (price/liquidity fallback). Currently the Moralis key returns `401`, so live lookup fails in this environment. |
| Wallet | **ConnectKit** (wagmi v2 + viem). Any ConnectKit-supported wallet. |
| Approvals | Max-uint256 ERC-20 approval to the 1inch router before a token sell; ETH is native. |
| Stack | React 18, Vite 7, Tailwind CSS v4 (`@theme` tokens), axios, react-icons (Lucide set), TanStack Query, wagmi, viem, ConnectKit. |
| Repo | `/home/ubuntu/Desktop/Chainiva-Swap/Chainiva-Swap` (uncommitted redesign in working tree). |
| Backend | **None.** Pure frontend SPA; no accounts, no server database, no email, no analytics. |

### What the app can actually do today

1. Paste/enter a Base ERC-20 contract address (or tap a "Popular" chip: USDC, WETH, DEGEN, BRETT) and fetch token data.
2. View token header (logo/initials, name, symbol, price, 24h change), four market stats (market cap, FDV, liquidity, total supply), four change intervals (5m / 1h / 6h / 24h), quick actions (copy address, BaseScan, DexScreener chart, Add token to wallet).
3. Swap ETH → token or token → ETH: amount entry, Max button (ETH max reserves a gas buffer), live quote preview (works even when disconnected), rate line, minimum received, price impact, estimated network fee, slippage settings (0.1% / 0.5% / 1% / custom), confirmation modal, approve + swap, success notice with BaseScan tx link.
4. Wallet states: disconnected, connecting, connected on Base, connected on wrong network (banner + "Switch to Base").
5. Errors surfaced inline: invalid address, Moralis 401/403/429/5xx, timeout/network error, insufficient ETH for gas, insufficient token/ETH balance, price-impact warnings.

### What does **not** exist (do not design as if it does)

- No user accounts, profiles, portfolios, or cross-session sync. Only localStorage `swap_history` (last 20 successful swaps) is written and **never displayed anywhere**.
- No token picker/search-by-symbol, no token-to-token, no limit orders, no DCA, no alerts, no price charts in-app (Chart opens DexScreener in a new tab).
- No token security/verification data (no honeypot check, contract audit, holder concentration, renounced ownership).
- No transaction history UI, no pending-transaction tracker beyond the button state.
- No docs, FAQ, About, blog, legal pages (Terms, Privacy), or real social links.
- No real brand kit: the logo is a hand-coded SVG placeholder; there is no wordmark file, brand color spec, or illustration.
- No analytics, no error reporting, no SEO pages beyond `index.html` meta tags, no OG image.
- No i18n, no fiat currency toggle (USD only), no light theme.

---

## 2. Current design system (the baseline to evolve)

All tokens live in `src/index.css` under Tailwind v4 `@theme`.

### Color
- Surfaces (custom `ink` scale): `ink-950 #070a12` (page), `ink-925 #090d18`, `ink-900 #0b1120` (cards), `ink-850 #0e1628`, `ink-800 #121c31`, `ink-700 #1a2740` (borders/hover).
- Text: `slate-100` primary, `slate-300` secondary, `slate-400` tertiary/helper, `slate-500` faint/placeholder.
- Accents: `cyan-300/400/500`, `blue-400/500/600`, occasional `violet-300/400` (third feature card, Add-token hover), `emerald-400` (success/positive), `red-400/500` (errors/negative), `amber-300` (caution).
- Structural borders are mostly `border-white/5`, `border-white/10`, surfaces `bg-white/[0.02]`–`bg-white/[0.04]` over the ink page.
- Known inconsistency: `Swap.jsx` hardcodes five hex colors for price-impact/detail values (`#fb7185`, `#fcd34d`, `#34d399`, `#94a3b8`, `#67e8f9`) that are not tokens.

### Type
- Display/UI: **Plus Jakarta Sans** (400–800) via Google Fonts.
- Data/mono: **IBM Plex Mono** (400–600) for addresses, numbers, micro-labels, percentages, "via 1inch".
- Scale in use: 10px–11px mono uppercase labels with wide tracking (`tracking-[0.15em]`–`[0.16em]`), 12–14px body/helper, 16–18px section/card headings, 24–30px `h1`.
- Numbers use `tabular-nums` in most (not all) places.

### Shape, spacing, layout
- Radii: `rounded-xl` (12px) for inputs/buttons/inner blocks, `rounded-2xl` (16px) for cards, `rounded-full` for chips.
- Page: `max-w-6xl` (1152px), `px-4 sm:px-6`. Centered symmetric column.
- Header: sticky, `h-16`, `bg-ink-950/80 backdrop-blur-xl`, bottom border `white/5`.
- Desktop grid (`lg` ≥1024px): `minmax(0,1fr) 400px`; left column = Explorer card then Token Info stacked; right column = Swap card, `position: sticky; top: 96px; row-span-2`.
- Mobile order: Explorer → Swap → Token Info (all `order-*`). Everything stacks in one column below `lg`.
- Breakpoints: Tailwind defaults plus custom `xs: 420px`.
- Feature strip: 3 equal cards (`sm:grid-cols-3`) below the main grid.

### Motion
- Named animations in `@theme`: `fade-up` (0.4s, hero/cards), `fade-in` (0.22s, alerts), `scale-in` (0.22s, modal overlay/panel), `slide-up` (0.28s, mobile sheet).
- Global `prefers-reduced-motion` override sets everything to 0.01ms.
- Transitions are mostly `transition-colors` and hover border/bg lightening; primary CTA adds `active:scale-[0.99]` and colored glow shadow.

### Accessibility already in place
- Skip-to-content link, `:focus-visible` ring (cyan 70%, 2px offset), semantic landmarks (`header`/`main`/`aside`/`footer`), `aria-labelledby` on sections, accessible form labels (sr-only where visual label is duplicated by icon), error `role="alert"`, modals with `role="dialog"`, `aria-modal`, ESC + overlay close, focus trap/return, body scroll lock.
- Text contrast was raised in the last pass; helper text is `slate-400` on ink (≈ 7:1), placeholders `slate-500` (≈ 4.6:1).
- Gaps: no `<html lang>` issues, but no live-region for quote updates/success announcement; icon-only buttons generally have `aria-label`s; modal `aria-describedby` not always set.

### Component inventory (where to look)
| File | Contains |
|---|---|
| `src/App.jsx` | Background layers (blurred cyan/blue blobs + masked grid), header (logo, ETH price pill with pulsing dot, wrong-network pill, wallet button), hero, Explorer card, swap `<aside>`, empty state, 3 feature cards, footer. |
| `src/components/Swap.jsx` | `TokenPanel`, `FlipButton`, `DetailRow`, `SwapButton`, `Notice`, `Modal`, `ModalHeader`, `ConfirmationModal`, `SettingsModal`, main `Swap` (quote debounce, balances, approval/swap execution, CTA state machine, success notice). |
| `src/components/TokenInfo.jsx` | `TokenLogoFallback` (gradient initials square), `ChangeArrow`, `StatTile`, `TokenInfoSkeleton`, main `TokenInfo`. |
| `src/components/WalletConnect.jsx` | ConnectKit button with disconnected/connecting/connected states. |
| `src/components/Logo.jsx` + `public/favicon.svg` | Placeholder SVG brand mark. |
| `src/components/ErrorBoundary.jsx` | Class error boundary fallback. |
| `src/index.css` | Tokens, keyframes, base layer, reduced motion. |
| `index.html` | Title, description, OG/Twitter tags, favicon, Google Fonts. |

### Current copy (exact strings)
- Hero: **"Swap tokens on Base"** / "Look up any Base token, review live market data, and trade from your wallet — non-custodial and fast."
- Explorer: **"Token Explorer"** · "BASE NETWORK · ERC-20" · placeholder "0x… token address" · "Paste" · "Fetch token data" · "Popular: USDC WETH DEGEN BRETT" · "Paste any Base ERC-20 contract address. Data sourced live from Moralis + DexScreener."
- Empty state: **"No token selected"** / "Search for a Base token above to see price, liquidity, and market data."
- Swap: **"Swap"** · "BASE" badge · "You pay" / "You receive" · "1 ETH = … TOKEN" · "via 1inch" · "Minimum received" · "Price impact" · "Network fee" · settings "Swap settings" · review "Review swap" with "You receive (approx.)", "Slippage tolerance", "Route: 1inch v6 · Base", "High price impact (…) — you may receive significantly less than the market rate" · CTAs: "Enter an amount", "Connect wallet", "Switch to Base", "Insufficient ETH for gas", "Insufficient TOKEN", "Review swap", "Confirming…", "Confirm swap" · success "Swap confirmed" + "View on BaseScan" · footer "Powered by 1inch · Base".
- Token info: **"Market data"** · "Market cap", "Fully diluted val.", "Liquidity", "Total supply" · disclaimer "Market data from Moralis + DexScreener and may lag on-chain prices. Always verify the contract address and do your own research before trading."
- Features: **"Fast on Base"** / "Low fees and quick confirmations on Base L2, with routing handled by 1inch." · **"Non-custodial"** / "Your keys, your tokens. Asset custody never leaves your wallet." · **"Live market data"** / "Prices, liquidity, and momentum sourced from Moralis and DexScreener."
- Footer: "Chainiva Swap · Non-custodial trading on Base" / "Powered by 1inch · DexScreener · Moralis".
- Error examples: "Token data provider rejected the request. Check that the Moralis API key is valid." · "Rate limit reached. Please wait a moment and try again." · "The request timed out. Check your connection and try again." · "Enter an amount to swap." · "Insufficient TOKEN balance." · "Enter a valid Base token address."

---

## 3. Hard constraints for the next design pass

Anything proposed must preserve these:

1. **Base-only, ETH ↔ token swaps** unless the roadmap explicitly changes. Don't mock token-to-token, multi-chain, fiat, or bridging as if they exist — if you show them, label them as upcoming/disabled with intent.
2. **Non-custodial** language must stay truthful: the app never holds keys or funds.
3. **Quote preview works while disconnected.** Wallet connection is only required to execute.
4. **No fabricated data.** When price impact, gas, or token data is unknown, show "—" or a skeleton, never a default like "0%" or a made-up fee. Never display fake USD totals, APYs, or "24h volume" for tokens unless wired to real data.
5. **Moralis 401 is an infrastructure problem, not a UI one.** Error copy must remain honest (provider rejected request), not "Token not found".
6. **Do not re-add the automatic `watchAsset` popup** after swaps; adding a token stays an explicit user action.
7. **No non-functional settings.** Don't add a deadline setting or other controls unless they are wired through to swap execution.
8. **Accessibility floor:** keyboard-operable modals with focus trap/return, visible focus, reduced-motion support, labels on icon-only buttons, no text below 11px for informational content if contrast is marginal, `role="alert"` for errors.
9. **Performance budget awareness:** current production bundle is ~1.48 MB JS (~506 KB gzip) mostly due to wallet/viem/wagmi. Any new heavy dependency (charting library, animation library, icon pack, illustration set) needs a clear payoff; prefer CSS/SVG.
10. **Tailwind v4 tokens only** in the main system — avoid reintroducing injected CSS or hardcoded hex values (fix the five in `Swap.jsx`).

---

## 4. Diagnosis: why the current page reads as "AI-generated"

This audit is deliberately blunt. The last redesign fixed usability and structure, but visually and editorially the page still uses the default AI-crypto-dashboard kit. A reviewer can spot these in 3 seconds:

| # | Tell | Where it is now |
|---|---|---|
| 1 | **Cyan → blue gradient text** on one word of the H1 | `"Base"` in "Swap tokens on Base" (`bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text`) |
| 2 | **Gradient CTA buttons with colored glow shadows** | "Fetch token data" (`from-cyan-500 to-blue-600 shadow-cyan-500/20`), Skip link, Logo/Favicon mark, token-initial fallback tile |
| 3 | **Blurred colored blobs + perspective-less grid overlay** background | Fixed cyan/blue `blur-3xl` circles + masked 56px grid behind the whole page (`App.jsx` lines 362–370) |
| 4 | **Uniform card chrome on everything** | Explorer, Swap, each Token Info section, all 3 feature cards, empty state are all `rounded-2xl border border-white/10 bg-ink-900/80` with the same padding. Nothing has more or less visual weight than anything else. |
| 5 | **The "three identical feature cards" trope** with icon-in-rounded-square and three slightly different accent tints (cyan / blue / violet) | Feature strip: Fast on Base, Non-custodial, Live market data |
| 6 | **Generic Lucide iconography at uniform 16/20px**, no custom pictograms, no illustration, no product imagery | Every icon on the page |
| 7 | **Empty-feeling page with no market density** — one token at a time, no chart, no list, no activity, no numbers except ETH price | Whole page; default state is a dashed "No token selected" box |
| 8 | **Mono uppercase micro-labels with wide tracking as decoration** | "BASE NETWORK · ERC-20", "Market data", "Powered by 1inch · Base" |
| 9 | **Marketing-filler copy** that could belong to any DEX | "non-custodial and fast", "Your keys, your tokens", "Look up any Base token, review live market data…" |
| 10 | **Infrastructure names presented as brand trust** | "Powered by 1inch · DexScreener · Moralis" in the footer and feature card copy; real products say who *they* are, what they guarantee, and link to docs/terms |
| 11 | **No human or brand presence** — no team/company name, no real logo, no social, no docs, no legal, no support path, no contact | Header, footer, about area |
| 12 | **Uniform symmetry and airiness** — everything centered/evenly spaced, generous empty space around sparse content, no editorial rhythm or surprise | Layout |
| 13 | **Token identity is fake when logo is missing** — gradient square with initials looks like a placeholder demo | `TokenLogoFallback` |
| 14 | **Emotional flatness** — no voice, no microcopy personality, no explanation of what happens next, no trust signals specific to on-chain risk (scam tokens, high price impact, approvals) | Throughout |

**Root cause:** there is no *context* behind the design — no brand, no audience, no real content, no opinions, no product point of view. With no context, the design can only fall back to generic patterns.

---

## 5. Missing design context (what must be supplied)

Each item below includes **why it changes design decisions** and **what "good" looks like**. Marked assumptions must be validated by the founder; do not treat them as facts.

### 5.1 Brand & identity — **highest impact, completely missing**
- **What is Chainiva?** Is it a standalone product, part of a larger "Chainiva" brand (wallet, aggregator, portfolio tracker, community)? Is "Swap" one product among several?
- **Brand assets:** real logo (SVG), wordmark, symbol/favicon, brand color(s), any existing typography, brand guidelines, existing site/app screens to match.
- **Brand personality in 3–5 adjectives** (e.g., "technical, calm, transparent" vs "bold, degen, fast"). The current design has no opinion — it is neutral-futuristic.
- **What should a visitor remember after 5 seconds?** (The current page answers nothing distinctively.)
- **Naming/domain:** is it chainiva.com / chainiva.xyz / app.chainiva.xyz? Is this a single-page app or a section of a larger site?
- **Without this, the next agent will only produce another tasteful generic dark crypto template.**

### 5.2 Audience & jobs-to-be-done — **assumed, not stated**
Current copy implicitly targets "any Base user". Pick the real primary segment(s):
- **A. Base-native degen traders** who paste contract addresses from X/Telegram, check liquidity/price quickly, and swap fast. Care about: speed, price impact, slippage, contract verification, charts, recent trades, token safety, low friction on mobile, wallet connect reliability.
- **B. Onchain newcomers / Base-curious users** who hold ETH on Base and want to buy a named token (e.g., DEGEN, BRETT) they heard about. Care about: plain-language guidance, token search by symbol/name, confidence/safety signals, "what happens next", fee clarity, fewer scary on-chain details.
- **C. Existing Chainiva users** if part of a broader product. Care about: continuity, portfolio, history.

For each real segment answer: device split expectation (mobile-first vs desktop), crypto literacy, what they do right before/after this page, and what they compare it to (Uniswap, Aerodrome, Base App, Maestro/Banana, DexScreener, Matcha, 1inch).

### 5.3 Product positioning & differentiators
- Why use Chainiva Swap instead of Uniswap/Aerodrome/1inch directly? Better token discovery? Simpler UI? Faster on Base? Better price impact visibility? Wallet support? Community? **If there is no differentiator, say so — design should then optimize for clarity/speed, not pretend.**
- **Roadmap:** token picker/search, token-to-token, charts, history, limit orders, alerts, multi-chain, portfolio, verified-token badges? Knowing what's coming (and what is permanent scope) prevents designing dead ends and tells us what "upcoming" UI to include.
- **Launch stage:** pre-launch/private beta/public? Is this a portfolio/marketing demo or a production product that will be audited? That determines how much legal/trust scaffolding is required.

### 5.4 Real content & data density
- **Token discovery content:** a curated/semantic list of Base tokens (symbols, names, logos, categories) or at least a vetted "Popular" set with real logos. Popular chips currently cover only USDC/WETH/DEGEN/BRETT.
- **Real token logos** and a plan for missing logos (not gradient initials alone).
- **Live market content** the app can legitimately show without new infra: ETH price (exists), token price/change (exists), liquidity, supply, market cap (exists), recently viewed tokens (could be local), recent swaps from `swap_history` (exists in localStorage but hidden). Anything like global TVL, trending tokens, or 24h volume needs a data source — confirm availability before designing it in.
- **Real numbers for social proof or stats** if any will be shown (don't fabricate "50k traders" or "$2B volume").
- **Wordmark/hero message options**, tagline, and tone-of-voice do/don't (e.g., "never use 'degen', 'ape', 'moon'", or the opposite).

### 5.5 Trust, safety & risk UX — **the biggest product-specific gap**
The app lets people approve tokens and swap real funds, yet shows no risk context. Missing:
- **Token safety signals:** verified/recognized status, warnings for tokens with no liquidity/low liquidity/high price impact/extreme volatility, newly created tokens (pair age), and clear "unverified token" framing. Data could come from DexScreener/Moralis or be a curated allowlist; if unavailable, the design must at least communicate uncertainty honestly.
- **Approval transparency:** users approve max uint256 to the 1inch router. Real apps explain "why am I approving?" and offer revoke/limited-approval context or at minimum honest copy before the approval tx. Currently the first transaction users see may just be an approval they didn't expect.
- **Transaction lifecycle:** pending / confirming / confirmed / failed states. There is a button label state, but no visible pending tx hash link, no "don't close" guidance, no error recovery beyond an inline error banner.
- **Human-readable error recovery:** what to do on slippage failure/revert, rejected signature, insufficient gas, RPC hiccup. Current messages are mostly provider-level.
- **Legal & compliance:** Terms of Service, Privacy Policy, risk disclaimer ("crypto assets are volatile; smart contracts carry risk; you are responsible for your own trades"). A non-custodial DEX will usually have these linked in the footer and acknowledged at first use. Confirm jurisdiction/entity/contact email.
- **Support / contact / community:** where does a stuck user go? (X, Discord, Telegram, email, docs.)

### 5.6 Information architecture & navigation
- The header currently has **only** logo + ETH price + wallet. No nav. Decide what else belongs: Docs/How it works, About, Tokens/Explore, Support, Terms, social links, or an explicit decision that this is a single-purpose app with no nav.
- Footer needs a real structure (product, resources, legal, social, copyright, entity name).
- Deep-linking: should the token address / swap pair live in the URL so users can share links to a token? (Currently everything is in-memory; refresh loses the token.) This is both UX and growth context.
- First-time onboarding: what should a user see before they paste an address? Currently empty state + popular chips.

### 5.7 Environment, devices, and platform conventions
- **Device priority:** mobile share (likely high for crypto) vs desktop. Current design puts Swap as a sticky desktop sidebar and second on mobile; validate against real usage.
- **Wallet modal/browser:** ConnectKit styling, WalletConnect/Coinbase Wallet/Smart Wallet support, mobile deep-linking behavior via WalletConnect. In-app browsers (X, Telegram, Warpcast/Mini App) are common on Base — decide if this needs to work there (and whether it's a Farcaster Mini App / Base App context).
- **Performance budget / hosting:** static host? Any plan for a backend proxy (needed for 1inch in production anyway)? That backend could also enable OG images, verified token allowlist, analytics.
- **Languages / regions / fiat:** English only? USD only? Any legal geo-restrictions (e.g., restricted regions) that need a UI?

### 5.8 Measurement & success criteria
- What does success look like: token lookups per visitor, wallet connect rate, swap conversion rate, time to first quote, error rate (currently Moralis 401 would make all lookups fail)?
- Any analytics tool / privacy constraints (cookie banner needed?)?
- Is there a design QA process, and what browsers/devices must be supported?

---

## 6. How to make it look real (anti-"AI-generated" direction)

### 6.1 Principles

1. **Replace decoration with information.** Remove the blurred gradient blobs and grid overlay. Instead, earn visual richness from real content: token logos, live numbers, a compact price/market summary, token lists, recent activity. A real trading surface is allowed to be busy in an organized way; empty space + glow = template.
2. **Kill the gradient kit.** No gradient text on headlines; no cyan→blue gradient buttons with colored glows; no gradient placeholder avatars for tokens. Use one confident accent color with solid fills, clear hover/active states, and neutral structural color. If a gradient/brand texture is kept, it should come from a real brand asset, used once and purposefully.
3. **Make the brand specific.** A real logo, a distinctive type pairing (not just "Plus Jakarta Sans + default mono" because it was convenient — consider a licensed/open display face with character, e.g. a grotesk with sharper personality, or an editorial serif paired with mono for numbers), a signature layout move, and a voice. Distinctiveness is the opposite of genericity.
4. **Adopt real platform conventions** instead of making every block a floating rounded card:
   - Group by function with spacing and hairline dividers rather than boxing everything.
   - Vary corner radii/containment by hierarchy (e.g., swap module as the one elevated focus object on desktop; explorer/info as flatter panels; tables/lists flush).
   - Use asymmetric or editorial layout where it helps scanning (e.g., desktop header with real nav, content left + swap right; token page with a wide stats band and an activity/history column).
   - Keep exact, familiar DEX affordances: token selector row, balance + Max inline, switch-direction button overlapping the two panels, rate/inverse-rate toggle, slippage gear, "You receive" output box, review → confirm sheet. Users trust convention here; novelty should be in clarity and polish, not in reinventing the swap form.
5. **Write copy like a product team, not a landing-page generator.**
   - Replace "non-custodial and fast" with concrete, specific statements: which chain, which router, what the user keeps control of, what fee (if any) Chainiva charges (state it plainly — "no Chainiva fee" or "0.3% fee" — confirm with founder), how quotes are sourced.
   - Helper text should reduce anxiety at the exact moment of doubt: next to price impact ("This is much worse than the market rate — check liquidity before swapping."), next to approvals ("Your wallet will ask you to allow 1inch to spend this token once."), next to a failing token lookup.
   - No exclamation marks, no "Your keys, your tokens", no filler superlatives.
6. **Show trust through specifics, not slogans.** Real links (docs, terms, privacy, support), a visible contract/router note, a genuine "verified token" or cautious "unverified token" treatment, transparent fee statement, honest disclaimers placed where they matter (not only buried in a footer line). If the brand has no docs/legal yet, flag that as a launch blocker rather than hiding the gap with an icon.
7. **Use real imagery/data.** Token logos from the data source; a human-readable market summary or mini sparkline if data allows; a real favicon/wordmark; possibly a subtle on-chain/technical motif derived from the brand (not stock photos, not abstract 3D blobs, not neon orbs).
8. **Add subtle craft, not noise.** Consider one restrained signature detail (e.g., a custom number font feature, a bespoke empty-state illustration, a consistent micro-animation on quote updates) rather than sprinkling effects everywhere. Respect `prefers-reduced-motion`.
9. **Design the hard states** — skeleton/shimmer that matches final layout, provider error, invalid address, no liquidity/no quote, wrong network, pending approval, pending swap, failed swap, success with tx hash, disconnected preview. Real products are judged by these, and templates only design the happy path.
10. **Consistency down to the token level.** Fix the hardcoded hex colors in `Swap.jsx`; make every semantic color a token (positive/negative/warning/accent/surface).

### 6.2 Possible directions (pick one with the founder; don't blend)

- **A. "Base-native utility, precise and calm."** Lightweight, fast, high-contrast dark UI with one brand accent (e.g., a deep blue or lime, not cyan-to-purple), tight grid, real Base ecosystem feel; emphasizes data density and speed; type: distinctive grotesk + mono numerals. Feels like a tool built by traders for traders.
- **B. "Trust-first onramp."** Friendlier, clearer hierarchy, larger type, guided first swap, prominent safety signals ("check before you swap"), plain-language explanations, visible fee/route transparency, strong footer with docs/legal/support. Feels like a consumer fintech product on Base.
- **C. "Editorial market terminal."** A more information-rich explorer: token list/market table as the landing view, selection opens a token detail with the swap module; typography-forward with an editorial display face and a light/dark option. Feels like a real market product rather than a single-form page.

Each direction must still respect Section 3 constraints.

### 6.3 Concrete quick wins for the next agent (low effort, high signal)
- Remove background blobs + grid, gradient H1 word, gradient CTA, gradient fallback avatars.
- Redesign the three-feature strip: either delete it or replace it with something informational (e.g., "How a swap works: 1 Quote → 2 Approve (first time) → 3 Confirm", or live Base stats), or fold trust points into the swap/review flow.
- Add real token logos and a clean fallback (outline glyph, not gradient initials).
- Add a compact "Recent activity" area sourced from `swap_history` (and empty state when none) OR explicitly decide to remove the unused history write.
- Add a header nav skeleton with only what exists (Explorer anchor, Docs/Support links once URLs exist).
- Expand the footer: About, Docs, Terms, Privacy, Risk disclosure, Support/social, entity/copyright.
- Add an OG image (`og:image`) and canonical/domain metadata.
- Replace "Powered by 1inch · DexScreener · Moralis" positioning with Who-We-Are + How-It-Works; keep provider attribution as small, honest data-source credit.
- Explain approvals and the transaction sequence before the first approval; link pending/confirmed tx hashes to BaseScan.
- Make token address / selected token reflected in the URL for shareability (hash or query param), if compatible with static hosting.

---

## 7. Assets & content the founder should provide

| Priority | Item | Needed for |
|---|---|---|
| P0 | Real logo (SVG) + wordmark + favicon | Header, footer, OG image, wallet prompts |
| P0 | Brand color(s) and 3–5 personality adjectives | Whole visual direction |
| P0 | Primary audience definition and device priority | IA, density, mobile decisions |
| P0 | Differentiator / why Chainiva Swap exists | Hero and positioning |
| P0 | Fee model (does Chainiva take a fee? who sets it?) | Honest fee display and review modal |
| P0 | Legal entity, contact email, support channel | Footer, legal pages, trust |
| P0 | Working production 1inch proxy + valid Moralis key | Feature actually works in prod |
| P1 | Links: Docs, Terms, Privacy, Risk disclosure, X/Discord/Telegram | Footer, trust, nav |
| P1 | Product scope/roadmap (token picker, charts, history, token-to-token, verified tokens) | What to design now vs omit |
| P1 | Verified-token/safety policy or data source | Risk UX |
| P1 | Real token logos/list & categories for discovery | Explorer density, realism |
| P2 | Tone-of-voice guide and sample copy | Consistent microcopy |
| P2 | Existing Chainiva product screens/assets (if any) | Brand continuity |
| P2 | Analytics/tooling and privacy constraints | Measurement, cookie/consent needs |
| P2 | Launch stage (beta/public) and audit status | Trust messaging |

---

## 8. Questions the next agent should get answered before proposing UI/UX

1. Who is the primary user, and what did they use before arriving here? (DexScreener → swap? X post? Word of mouth?)
2. Is Chainiva Swap a standalone product or one module of a larger Chainiva brand? What exists already?
3. What is the single thing that makes it different from swapping on Uniswap/Aerodrome/1inch?
4. What is the fee model, and can it be stated plainly in the UI?
5. Which features are truly in scope in the next 1–2 releases (token picker, charts, tx history, token-to-token, verified-token checks, multi-chain)?
6. Does the team have access to token verification data or a curated allowlist?
7. What legal pages and support channels exist or will exist at launch?
8. What is the brand's voice — and what should it never sound like?
9. What does real usage look like: mobile vs desktop, wallet breakdown, in-app browsers (X/Telegram/Farcaster)?
10. Are there analytics goals (lookups, connects, swaps) that the design should optimize?

---

## 9. Definition of done for the next design pass

A proposal/implementation is ready only if:
- [ ] It is anchored in one of the direction choices (or an explicit founder brief), not a blend.
- [ ] No gradient text, no colored-blob backgrounds, no purple/cyan-glow default kit, no uniform card grid of identical features.
- [ ] Real brand assets/logo and real or explicitly-marked-placeholder content are used; nothing fabricated (no fake stats, fees, volume, team, or testimonials).
- [ ] Every state is designed: disconnected preview, connected, wrong network, loading/skeleton, invalid address, provider error (401/429/timeout), no quote/insufficient liquidity, insufficient balance/gas, approval pending, swap pending, swap success (tx link), swap failure with recovery.
- [ ] Swap flow follows familiar DEX conventions and preserves constraints in Section 3 (no auto-watchAsset, no fake fee/impact, works disconnected for quotes).
- [ ] Trust/risk content is addressed: approval explanation, price-impact warnings, unverified-token handling, data disclaimers, legal/support paths (or documented as blockers).
- [ ] Footer/header navigation reflects only real destinations; dead links removed.
- [ ] Accessibility checks pass: keyboard traverses everything, focus visible and trapped in modals, ESC/overlay close, labels on icon-only controls, reduced motion, contrast ≥ 4.5:1 for body text and ≥ 3:1 for large text/UI components, semantic headings.
- [ ] Responsive at 360 / 390 / 768 / 1024 / 1440, no horizontal scroll, mobile order makes the swap reachable quickly.
- [ ] All colors come from tokens; hardcoded hex in `Swap.jsx` removed.
- [ ] Build passes, ESLint passes with `--max-warnings=0`, bundle impact justified.
- [ ] Verified visually in browser (desktop + mobile) and with live quote flow through the dev proxy.

---

## 10. Reference categories (for calibration, not copying)

- **DEX/direct swap conventions:** Uniswap web app, Aerodrome Finance, Matcha, 1inch app, CoW Swap — for swap form conventions, approval UX, quote detail layouts, and how fee/route transparency is shown.
- **Base ecosystem look & feel:** Base app / Base ecosystem sites, DexScreener token pages — for how real Base tokens, logos, and market data are presented.
- **Trust & risk patterns:** Rabby / MetaMask simulation & warnings, Pocket Universe-style "what will happen" transaction previews, token safety badges from DexScreener/GoPlus-style tools.
- **Editorial/data-dense fintech:** trading terminals (e.g., Hyperliquid UI density), modern brokerage apps — for hierarchy with dense numbers without card soup.
- **Brand distinctiveness:** real Base-native products' landing/app pages — notice they lead with product UI and real data, not abstract gradient marketing heroes.
