import type { ShowSectionButtonProps } from "../../types/Dashboard";

// A hidden status strip part, as a button that shows it again.
const ShowSectionButton = ({
  name,
  onShow,
  autoFocus,
}: ShowSectionButtonProps) => (
  <button
    onClick={onShow}
    // Only after Hide was pressed, so focus isn't lost with that button.
    autoFocus={autoFocus}
    className="rounded-full border border-gray-700 px-3 py-1 text-xs text-gray-300 hover:border-violet-400 hover:text-strong transition-colors"
  >
    Show {name}
  </button>
);

export default ShowSectionButton;
