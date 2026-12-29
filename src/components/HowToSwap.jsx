// src/components/HowToSwap.jsx
import { useState } from "react";

const STEPS = [
  {
    number: "1",
    short: "Look up",
    lead: "Look up a Base token",
    detail:
      "paste its 0x address below, or pick one from the ticker or Token Directory.",
  },
  {
    number: "2",
    short: "Review",
    lead: "Review the market data",
    detail:
      "check price, liquidity, supply and recent price moves before trading.",
  },
  {
    number: "3",
    short: "Swap",
    lead: "Enter an amount & confirm",
    detail:
      "preview a live 1inch quote, then approve and confirm in your wallet.",
  },
];

/**
 * Three-step explainer matching the stacked lookup → review → swap flow.
 * Desktop renders all three steps as a horizontal strip; mobile shows compact,
 * tappable step tabs with the active step's explanation underneath.
 * Collapsible via the parent.
 */
export default function HowToSwap({ isHidden, onToggle }) {
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const activeStep = STEPS[activeStepIndex];

  return (
    <section
      aria-labelledby="how-to-swap-title"
      className="rounded-xl border border-line bg-canvas-deep/60"
    >
      <div className="flex items-center justify-between gap-3 px-5 py-3">
        <h2
          id="how-to-swap-title"
          className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-accent"
        >
          HOW TO SWAP
        </h2>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={!isHidden}
          aria-controls="how-to-swap-steps"
          className="text-xs font-semibold text-accent underline-offset-4 hover:underline"
        >
          {isHidden ? "Show" : "Hide"}
        </button>
      </div>

      {!isHidden && (
        <div id="how-to-swap-steps">
          {/* Mobile: compact step tabs */}
          <div className="border-t border-line px-4 py-3.5 sm:hidden">
            <div
              role="tablist"
              aria-label="How to swap steps"
              className="grid grid-cols-3 gap-1 rounded-lg border border-line bg-inset p-1"
            >
              {STEPS.map((step, index) => {
                const isActive = index === activeStepIndex;
                return (
                  <button
                    key={step.number}
                    type="button"
                    role="tab"
                    id={`how-to-step-tab-${step.number}`}
                    aria-selected={isActive}
                    aria-controls="how-to-step-panel"
                    onClick={() => setActiveStepIndex(index)}
                    className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold transition-colors ${
                      isActive
                        ? "bg-card text-ink shadow-sm ring-1 ring-line"
                        : "text-muted hover:text-ink"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`flex h-4 w-4 items-center justify-center rounded-full font-mono text-[10px] font-bold ${
                        isActive
                          ? "bg-brand text-white"
                          : "border border-line bg-card text-muted"
                      }`}
                    >
                      {step.number}
                    </span>
                    {step.short}
                  </button>
                );
              })}
            </div>
            <p
              id="how-to-step-panel"
              role="tabpanel"
              aria-labelledby={`how-to-step-tab-${activeStep.number}`}
              className="mt-3 px-1 text-xs leading-relaxed text-muted"
            >
              <strong className="font-bold text-ink">{activeStep.lead}</strong>{" "}
              {activeStep.detail}
            </p>
          </div>

          {/* Desktop / tablet: all three steps in a row */}
          <ol className="hidden border-t border-line px-5 py-4 sm:grid sm:grid-cols-3 sm:gap-0 sm:divide-x sm:divide-line">
            {STEPS.map((step, index) => (
              <li
                key={step.number}
                className={`flex items-start gap-2.5 ${
                  index === 0 ? "sm:pr-4" : "sm:px-4 sm:last:pr-0"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-brand/30 bg-brand/[0.07] font-mono text-[10px] font-bold text-accent"
                >
                  {step.number}
                </span>
                <p className="text-xs leading-relaxed text-muted">
                  <strong className="font-bold text-ink">{step.lead}</strong>{" "}
                  {step.detail}
                </p>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
