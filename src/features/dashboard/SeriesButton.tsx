import type { SeriesButtonProps } from "../../types/Dashboard";

// One of the chart's lines as a button: its colour, name and today's total.
// Pressing it hides or shows the line (aria-pressed: shown).
const SeriesButton = ({
  label,
  color,
  total,
  isShown,
  isDashed,
  onToggle,
}: SeriesButtonProps) => (
  <button
    onClick={onToggle}
    aria-pressed={isShown}
    className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors hover:border-violet-400 ${isShown ? "border-gray-700 text-gray-200" : "border-gray-800 text-gray-500"}`}
  >
    <svg width="14" height="4" aria-hidden="true">
      <line
        x1="0"
        y1="2"
        x2="14"
        y2="2"
        stroke={color}
        strokeWidth="3"
        strokeDasharray={isDashed ? "4 2" : undefined}
        opacity={isShown ? 1 : 0.35}
      />
    </svg>
    {label}
    <span className="font-semibold tabular-nums">{total}</span>
  </button>
);

export default SeriesButton;
