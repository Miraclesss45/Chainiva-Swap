import { useState } from "react";
import { LuArrowUpDown } from "react-icons/lu";

/**
 * Button between the pay/receive panels that swaps the direction of the trade.
 * The local rotation state only drives the icon animation; the parent resets
 * the form fields.
 */
export default function FlipDirectionButton({ onFlip }) {
  const [rotationDegrees, setRotationDegrees] = useState(0);

  return (
    <div className="relative z-10 flex h-0 items-center justify-center">
      <button
        type="button"
        aria-label="Switch swap direction"
        title="Switch direction"
        onClick={() => {
          setRotationDegrees((degrees) => degrees + 180);
          onFlip();
        }}
        className="flex h-9 w-9 items-center justify-center rounded-lg border border-frame bg-card text-ink-soft shadow-sm transition-colors hover:border-brand hover:text-accent active:scale-90"
      >
        <LuArrowUpDown
          className="h-4 w-4 transition-transform duration-300"
          style={{ transform: `rotate(${rotationDegrees}deg)` }}
        />
      </button>
    </div>
  );
}
