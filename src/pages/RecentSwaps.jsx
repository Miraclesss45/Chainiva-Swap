// src/pages/RecentSwaps.jsx
import { useEffect, useState } from "react";
import {
  LuArrowRight,
  LuExternalLink,
  LuHistory,
  LuTrash2,
} from "react-icons/lu";
import { explorer } from "../config/chain";
import {
  clearSwapHistory,
  readSwapHistory,
  SWAP_HISTORY_EVENT,
} from "../lib/history";

/** Formats a history timestamp, tolerating malformed values. */
function formatSwapTimestamp(timestamp) {
  const date = new Date(Number(timestamp));
  if (Number.isNaN(date.getTime())) return "Unknown date";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Shortens a transaction hash for display: 0x1234abcd…ef567890. */
function shortenHash(hash) {
  if (!hash || hash.length <= 18) return hash || "—";
  return `${hash.slice(0, 10)}…${hash.slice(-6)}`;
}

/**
 * Recent Swaps: confirmed swaps recorded in this browser's localStorage.
 * History never leaves the device and is cleared with one explicit action.
 */
export default function RecentSwaps() {
  const [entries, setEntries] = useState(() => readSwapHistory());
  const [isConfirmingClear, setIsConfirmingClear] = useState(false);

  useEffect(() => {
    const refreshEntries = () => setEntries(readSwapHistory());
    window.addEventListener(SWAP_HISTORY_EVENT, refreshEntries);
    window.addEventListener("storage", refreshEntries);
    return () => {
      window.removeEventListener(SWAP_HISTORY_EVENT, refreshEntries);
      window.removeEventListener("storage", refreshEntries);
    };
  }, []);

  const handleClearHistory = () => {
    clearSwapHistory();
    setIsConfirmingClear(false);
  };

  return (
    <div className="animate-fade-up">
      {/* Intro band */}
      <section className="mb-5">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-accent">
          RECENT SWAPS · LOCAL TO THIS BROWSER
        </p>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              Your recent swaps.
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Confirmed swaps from this browser, newest first. The record is
              stored locally and never uploaded to a server.
            </p>
          </div>

          {entries.length > 0 && (
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {isConfirmingClear ? (
                <>
                  <button
                    type="button"
                    onClick={handleClearHistory}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-negative/30 bg-negative-soft px-3 text-xs font-bold text-negative transition-colors hover:bg-negative/10"
                  >
                    <LuTrash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Clear all ({entries.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsConfirmingClear(false)}
                    className="inline-flex h-9 items-center rounded-lg border border-line bg-card px-3 text-xs font-semibold text-ink-soft transition-colors hover:border-frame hover:text-ink"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsConfirmingClear(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-card px-3 text-xs font-semibold text-ink-soft transition-colors hover:border-frame hover:text-ink"
                >
                  <LuTrash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear history
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {entries.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-card px-6 py-14 text-center">
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg border border-line bg-inset text-muted">
            <LuHistory className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="font-display text-base font-extrabold tracking-tight text-ink">
            No swaps recorded yet
          </h2>
          <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-muted">
            Confirmed swaps made in this browser will appear here with a
            BaseScan link. Quotes, rejected transactions and pending swaps are
            not recorded.
          </p>
          <a
            href="#/swap"
            className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-brand px-4 text-sm font-bold text-white transition-colors hover:bg-brand-strong"
          >
            Open Swap Terminal
            <LuArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      ) : (
        <ol className="divide-y divide-line overflow-hidden rounded-xl border border-frame bg-card shadow-card">
          {entries.map((entry) => {
            const isSell = entry.type === "TOKEN_TO_ETH";
            return (
              <li
                key={`${entry.hash}-${entry.timestamp}`}
                className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border font-mono text-[10px] font-bold ${
                      isSell
                        ? "border-warning/30 bg-warning-soft text-warning"
                        : "border-brand/25 bg-brand/[0.07] text-accent"
                    }`}
                  >
                    {isSell ? "SELL" : "BUY"}
                  </span>
                  <div className="min-w-0">
                    <p className="break-words font-mono text-sm font-bold text-ink">
                      {entry.summary}
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted">
                      <span className="font-semibold uppercase tracking-wide text-positive">
                        Confirmed
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatSwapTimestamp(entry.timestamp)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">
                        {isSell ? "Token → ETH" : "ETH → Token"}
                      </span>
                    </p>
                  </div>
                </div>

                <a
                  href={explorer.tx(entry.hash)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`View transaction ${entry.hash} on BaseScan`}
                  className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-lg border border-line bg-card px-3 py-2 font-mono text-[11px] font-semibold text-ink transition-colors hover:border-frame hover:bg-inset sm:self-auto"
                >
                  {shortenHash(entry.hash)}
                  <LuExternalLink
                    className="h-3.5 w-3.5 text-muted"
                    aria-hidden="true"
                  />
                </a>
              </li>
            );
          })}
        </ol>
      )}

      <p className="mt-3 px-1 text-[11px] leading-relaxed text-muted">
        Up to 20 confirmed swaps are kept in this browser. Clearing history is
        permanent and only affects this device.
      </p>
    </div>
  );
}
