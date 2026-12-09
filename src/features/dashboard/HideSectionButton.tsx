import type { HideSectionButtonProps } from "../../types/Dashboard";

// "Hide" in a status strip part's header. The part then shrinks to a Show
// button at the bottom of the strip.
const HideSectionButton = ({
  name,
  onHide,
  autoFocus,
}: HideSectionButtonProps) => (
  <button
    onClick={onHide}
    aria-label={`Hide ${name}`}
    // Only after Show was pressed, so focus stays where the user was.
    autoFocus={autoFocus}
    className="text-xs text-gray-400 underline hover:text-gray-200"
  >
    Hide
  </button>
);

export default HideSectionButton;
