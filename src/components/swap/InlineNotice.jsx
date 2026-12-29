import {
  LuCircleAlert,
  LuCircleCheck,
  LuTriangleAlert,
} from "react-icons/lu";

// Visual styles for the three inline message severities.
const NOTICE_VARIANTS = {
  error: {
    containerClass: "border-negative/25 bg-negative-soft text-negative",
    icon: LuCircleAlert,
    iconClass: "text-negative",
  },
  warn: {
    containerClass: "border-warning/30 bg-warning-soft text-warning",
    icon: LuTriangleAlert,
    iconClass: "text-warning",
  },
  success: {
    containerClass: "border-positive/25 bg-positive-soft text-positive",
    icon: LuCircleCheck,
    iconClass: "text-positive",
  },
};

/**
 * Inline status banner. Error notices get role="alert" so screen readers
 * announce them; warnings/success are informational.
 */
export default function InlineNotice({ variant, children }) {
  const styles = NOTICE_VARIANTS[variant] ?? NOTICE_VARIANTS.warn;
  const Icon = styles.icon;

  return (
    <div
      role={variant === "error" ? "alert" : undefined}
      className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed ${styles.containerClass}`}
    >
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${styles.iconClass}`} />
      <div className="min-w-0 flex-1 break-words">{children}</div>
    </div>
  );
}
