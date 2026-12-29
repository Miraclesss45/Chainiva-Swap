/** Label/value row used inside the quote details and swap review summary. */
export default function DetailRow({ label, value, valueColor }) {
  return (
    <div className="flex items-start justify-between gap-3 py-2.5 text-xs">
      <span className="shrink-0 text-muted">{label}</span>
      <span
        className="max-w-[62%] break-words text-right font-mono font-semibold tabular-nums text-ink"
        style={valueColor ? { color: valueColor } : undefined}
      >
        {value}
      </span>
    </div>
  );
}
