// Local swap history stored in localStorage. It never leaves the browser and
// is only treated as an informational record of confirmed swaps.

export const SWAP_HISTORY_KEY = "swap_history";
export const SWAP_HISTORY_EVENT = "chainiva:swap-history";

function isHistoryEntry(entry) {
  return (
    entry &&
    typeof entry === "object" &&
    typeof entry.hash === "string" &&
    entry.hash.length > 0 &&
    typeof entry.summary === "string" &&
    Number.isFinite(Number(entry.timestamp))
  );
}

/** Reads and validates the locally stored swap history (newest first). */
export function readSwapHistory() {
  try {
    const parsed = JSON.parse(localStorage.getItem(SWAP_HISTORY_KEY) || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isHistoryEntry);
  } catch {
    return [];
  }
}

/** Prepends an entry to history (best-effort; storage may be unavailable). */
export function saveSwapHistoryEntry(entry, limit) {
  try {
    const next = [entry, ...readSwapHistory()].slice(0, limit);
    localStorage.setItem(SWAP_HISTORY_KEY, JSON.stringify(next));
    notifySwapHistoryChanged();
    return true;
  } catch {
    return false;
  }
}

/** Removes all locally stored swap history. */
export function clearSwapHistory() {
  try {
    localStorage.removeItem(SWAP_HISTORY_KEY);
  } catch {
    // Storage disabled — nothing to clear.
  }
  notifySwapHistoryChanged();
}

/** Notifies listeners (e.g. the Recent Swaps view) that history changed. */
export function notifySwapHistoryChanged() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(SWAP_HISTORY_EVENT));
}
