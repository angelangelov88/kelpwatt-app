import InfoTip from "./InfoTip";
import type { ColumnHeaderProps } from "../types/Common";

// aria-disabled rather than disabled while busy, so keyboard focus stays on
// the button.
const ColumnHeader = ({
  id,
  provider,
  covers,
  tip,
  buttonLabel,
  busyLabel,
  isBusy,
  onClick,
}: ColumnHeaderProps) => {
  const handleClick = () => {
    if (isBusy) return;
    onClick();
  };

  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2 min-w-0">
        <h2 id={id} className="text-lg font-semibold text-strong">
          {provider}
          <span className="font-normal text-gray-400"> · {covers}</span>
        </h2>
        <InfoTip label={provider}>{tip}</InfoTip>
      </div>
      <button
        onClick={handleClick}
        aria-disabled={isBusy}
        className="shrink-0 px-3 py-1.5 rounded-xl text-sm font-medium bg-gray-700 hover:bg-gray-600 aria-disabled:opacity-40 aria-disabled:cursor-not-allowed aria-disabled:hover:bg-gray-700 transition-colors"
      >
        {isBusy ? busyLabel : buttonLabel}
      </button>
    </div>
  );
};

export default ColumnHeader;
