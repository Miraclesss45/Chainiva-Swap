import { LuLoaderCircle, LuZap } from "react-icons/lu";

// Styling per CTA state:
// - ready: solid blue primary action
// - loading: non-interactive progress state
// - danger: blocked swap condition
// - dangerClickable: wrong-network prompt that still performs an action
// - disabled: no action available
const VARIANT_CLASSES = {
  ready: "bg-brand text-white hover:bg-brand-strong",
  danger:
    "border border-negative/30 bg-negative-soft text-negative hover:bg-negative/10",
  dangerClickable:
    "border border-negative/40 bg-negative-soft text-negative hover:bg-negative/15",
  loading: "cursor-wait border border-line bg-inset text-muted",
  disabled: "cursor-not-allowed border border-line bg-inset text-muted/70",
};

/**
 * Full-width primary swap button. It is only clickable when the parent passes
 * an `onClick` handler; otherwise it renders disabled. `leadingIcon` may be
 * "zap" to show the swap glyph (hidden while loading).
 */
export default function SwapActionButton({
  variant = "disabled",
  label,
  onClick,
  leadingIcon,
}) {
  const isLoading = variant === "loading";
  const isClickable = Boolean(onClick) && !isLoading;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      aria-busy={isLoading || undefined}
      className={`flex h-12 w-full items-center justify-center gap-2 rounded-lg text-sm font-bold tracking-tight transition-all duration-150 ${
        isClickable ? "active:scale-[0.99]" : ""
      } ${VARIANT_CLASSES[variant] ?? VARIANT_CLASSES.disabled}`}
    >
      {isLoading ? (
        <LuLoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : leadingIcon === "zap" ? (
        <LuZap className="h-4 w-4" aria-hidden="true" />
      ) : null}
      {label}
    </button>
  );
}
