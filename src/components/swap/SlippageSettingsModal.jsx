import { useState } from "react";
import {
  HIGH_SLIPPAGE,
  MAX_SLIPPAGE,
  MIN_SLIPPAGE,
} from "../../config/constants";
import { sanitizeDecimalInput } from "../../lib/format";
import { Modal, ModalHeader } from "../ui/Modal";
import InlineNotice from "./InlineNotice";

const SLIPPAGE_PRESETS = [0.1, 0.5, 1.0];

/**
 * Slippage tolerance dialog. The text field keeps a local draft while typing
 * so partially entered values (e.g. "0.") are not immediately overwritten;
 * only values inside [MIN_SLIPPAGE, MAX_SLIPPAGE] are propagated to the swap.
 *
 * The parent mounts this component only while the dialog is open, so the draft
 * starts from the current tolerance each time.
 */
export default function SlippageSettingsModal({
  onClose,
  slippagePercent,
  onSlippageChange,
}) {
  const [draftSlippage, setDraftSlippage] = useState(() =>
    String(slippagePercent),
  );
  const parsedDraft = Number(draftSlippage);
  const hasHighSlippage =
    Number.isFinite(parsedDraft) && parsedDraft > HIGH_SLIPPAGE;

  const handleDraftChange = (rawInput) => {
    const sanitized = sanitizeDecimalInput(rawInput);
    setDraftSlippage(sanitized);
    const value = Number(sanitized);
    if (
      sanitized !== "" &&
      Number.isFinite(value) &&
      value >= MIN_SLIPPAGE &&
      value <= MAX_SLIPPAGE
    ) {
      onSlippageChange(value);
    }
  };

  // Reset to the last applied tolerance if the draft is empty, unparsable,
  // or outside the range that is actually propagated to the swap.
  const handleDraftBlur = () => {
    const value = Number(draftSlippage);
    if (
      draftSlippage === "" ||
      !Number.isFinite(value) ||
      value < MIN_SLIPPAGE ||
      value > MAX_SLIPPAGE
    ) {
      setDraftSlippage(String(slippagePercent));
    }
  };

  return (
    <Modal onClose={onClose} labelledBy="settings-title">
      <ModalHeader
        titleId="settings-title"
        title="Swap settings"
        onClose={onClose}
      />

      <div className="p-5">
        <p className="text-[13px] font-semibold text-ink">
          Slippage tolerance
        </p>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          The maximum price movement you&apos;ll accept before the swap reverts.
        </p>

        <div className="mt-3.5 flex gap-2">
          {SLIPPAGE_PRESETS.map((preset) => {
            const isActive = slippagePercent === preset;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  onSlippageChange(preset);
                  setDraftSlippage(String(preset));
                }}
                aria-pressed={isActive}
                className={`flex-1 rounded-lg border py-2.5 font-mono text-[13px] font-semibold transition-colors ${
                  isActive
                    ? "border-brand bg-brand/[0.07] text-accent"
                    : "border-line bg-card text-ink-soft hover:border-frame hover:text-ink"
                }`}
              >
                {preset}%
              </button>
            );
          })}
        </div>

        <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-line bg-inset px-3.5 py-2.5 focus-within:border-brand">
          <label htmlFor="custom-slippage" className="sr-only">
            Custom slippage percentage
          </label>
          <input
            id="custom-slippage"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={draftSlippage}
            onChange={(event) => handleDraftChange(event.target.value)}
            onBlur={handleDraftBlur}
            placeholder="Custom"
            className="min-w-0 flex-1 bg-transparent font-mono text-sm font-semibold text-ink placeholder-muted/70 outline-none"
          />
          <span className="font-mono text-sm text-muted">%</span>
        </div>

        {hasHighSlippage && (
          <div className="mt-3">
            <InlineNotice variant="warn">
              High slippage increases the risk of an unfavourable trade
              (front-running or sandwich attacks).
            </InlineNotice>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full rounded-lg bg-brand py-3 text-sm font-bold text-white transition-colors hover:bg-brand-strong"
        >
          Done
        </button>
      </div>
    </Modal>
  );
}
