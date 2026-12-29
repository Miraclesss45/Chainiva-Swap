// src/components/Logo.jsx

/**
 * Chainiva brand mark: a rounded tile with a "C" arc drawn in the card colour.
 * In the light theme it is an ink tile with a white arc; in the dark theme it
 * inverts to a parchment tile with an ink arc, like a letterpress seal.
 */
export default function Logo({ className = "h-8 w-8" }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[9px] bg-ink ring-1 ring-inset ring-line/70 ${className}`}
    >
      <svg viewBox="0 0 64 64" className="h-full w-full text-card" fill="none">
        <path
          d="M42 21.5a15 15 0 1 0 0 21"
          stroke="currentColor"
          strokeWidth="7.5"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}
