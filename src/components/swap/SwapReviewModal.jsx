import { LuArrowUpDown, LuLoaderCircle } from "react-icons/lu";
import { HIGH_PRICE_IMPACT } from "../../config/constants";
import { Modal, ModalHeader } from "../ui/Modal";
import DetailRow from "./DetailRow";
import InlineNotice from "./InlineNotice";
import { getPriceImpactColor } from "./priceImpact";

/**
 * Final review dialog shown before a swap is submitted. It summarizes the
 * quoted amounts, slippage limits, price impact, and estimated fee, and keeps
 * the confirm/cancel controls locked while the transaction is in progress.
 *
 * The parent mounts this component only while the dialog is open, so its
 * content always reflects the latest quote.
 */
export default function SwapReviewModal({
  onClose,
  onConfirm,
  isSubmitting,
  swapSummary,
}) {
  const {
    payAmount,
    paySymbol,
    receiveAmount,
    receiveSymbol,
    minimumReceived,
    slippagePercent,
    priceImpactPercent,
    networkFeeEth,
  } = swapSummary;

  const priceImpactColor = getPriceImpactColor(priceImpactPercent);
  const hasHighPriceImpact =
    priceImpactPercent !== null && priceImpactPercent > HIGH_PRICE_IMPACT;

  return (
    <Modal
      onClose={onClose}
      labelledBy="review-swap-title"
      closeDisabled={isSubmitting}
    >
      <ModalHeader
        titleId="review-swap-title"
        title="Review swap"
        onClose={onClose}
        disabled={isSubmitting}
      />

      <div className="max-h-[75vh] overflow-y-auto p-5 scrollbar-thin">
        <div className="flex flex-col gap-1.5">
          <div className="rounded-lg rounded-b-sm border border-line bg-inset px-4 py-3">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
              You pay
            </p>
            <p className="mt-1 break-all font-mono text-2xl font-bold tracking-tight text-ink">
              {payAmount}{" "}
              <span className="text-base font-semibold text-muted">
                {paySymbol}
              </span>
            </p>
          </div>

          <div className="relative z-10 flex h-0 items-center justify-center">
            <span className="absolute -top-3.5 flex h-7 w-7 items-center justify-center rounded-lg border border-frame bg-card text-ink-soft">
              <LuArrowUpDown className="h-3.5 w-3.5" />
            </span>
          </div>

          <div className="rounded-lg rounded-t-sm border border-brand/30 bg-inset px-4 py-3">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
              You receive (approx.)
            </p>
            <p className="mt-1 break-all font-mono text-2xl font-bold tracking-tight text-accent">
              {receiveAmount}{" "}
              <span className="text-base font-semibold text-muted">
                {receiveSymbol}
              </span>
            </p>
          </div>
        </div>

        <div className="mt-4 divide-y divide-line border-y border-line">
          <DetailRow
            label="Minimum received"
            value={`${minimumReceived} ${receiveSymbol}`}
          />
          <DetailRow
            label="Slippage tolerance"
            value={`${slippagePercent}%`}
          />
          {priceImpactPercent !== null && (
            <DetailRow
              label="Price impact"
              value={`${priceImpactPercent.toFixed(2)}%`}
              valueColor={priceImpactColor}
            />
          )}
          <DetailRow
            label="Network fee"
            value={networkFeeEth !== null ? `~${networkFeeEth} ETH` : "—"}
            valueColor="var(--color-muted)"
          />
          <DetailRow
            label="Route"
            value="1inch v6 · Base"
            valueColor="var(--color-accent)"
          />
        </div>

        {hasHighPriceImpact && (
          <div className="mt-3">
            <InlineNotice variant="warn">
              High price impact ({priceImpactPercent.toFixed(2)}%) — you may
              receive significantly less than the market rate.
            </InlineNotice>
          </div>
        )}

        <div className="mt-5 flex gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="flex-1 rounded-lg border border-frame bg-card py-3 text-sm font-bold text-ink transition-colors hover:bg-inset disabled:cursor-not-allowed disabled:opacity-40"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isSubmitting}
            className="flex flex-[2] items-center justify-center gap-2 rounded-lg bg-brand py-3 text-sm font-bold text-white transition-colors hover:bg-brand-strong disabled:cursor-wait disabled:opacity-80"
          >
            {isSubmitting && (
              <LuLoaderCircle className="h-4 w-4 animate-spin" />
            )}
            {isSubmitting ? "Confirming…" : "Confirm swap"}
          </button>
        </div>
        <p className="mt-3 text-center text-[11px] leading-relaxed text-muted">
          You&apos;ll be prompted to approve the token if needed, then confirm
          in your wallet.
        </p>
      </div>
    </Modal>
  );
}
